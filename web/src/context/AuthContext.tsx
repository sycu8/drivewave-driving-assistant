import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { DriveSession, Entitlements, TopicPreference, User, UserProfile } from '@drivewave/shared';
import { api, setToken, getToken } from '../api/client';

interface MeResponse {
  user: User;
  profile: UserProfile | null;
  topicPreferences: TopicPreference[];
  entitlements: Entitlements | null;
  activeSession: DriveSession | null;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  topicPreferences: TopicPreference[];
  entitlements: Entitlements | null;
  activeSession: DriveSession | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [topicPreferences, setTopicPreferences] = useState<TopicPreference[]>([]);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [activeSession, setActiveSession] = useState<DriveSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    const data = await api<MeResponse>('/api/me');
    setUser(data.user);
    setProfile(data.profile);
    setTopicPreferences(data.topicPreferences);
    setEntitlements(data.entitlements);
    setActiveSession(data.activeSession);
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => {
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ user: User; token: string }>('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    await refresh();
  }, [refresh]);

  const signup = useCallback(async (email: string, password: string, name: string) => {
    const data = await api<{ user: User; token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    });
    setToken(data.token);
    await refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/session', { method: 'DELETE' });
    } catch {
      /* ignore */
    }
    setToken(null);
    setUser(null);
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      topicPreferences,
      entitlements,
      activeSession,
      loading,
      refresh,
      login,
      signup,
      logout,
    }),
    [user, profile, topicPreferences, entitlements, activeSession, loading, refresh, login, signup, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
