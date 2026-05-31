import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { DriveSession, Entitlements, TopicPreference, User, UserProfile } from '@drivewave/shared';
import { api, setToken } from '../api/client';
import { syncVoiceLanguageFromProfile } from '../lib/vietnamese-tts';

export interface MeResponse {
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
  refresh: () => Promise<MeResponse | null>;
  login: (email: string, password: string) => Promise<MeResponse>;
  signup: (email: string, password: string, name: string) => Promise<MeResponse>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function applyMe(
  data: MeResponse,
  setters: {
    setUser: (u: User | null) => void;
    setProfile: (p: UserProfile | null) => void;
    setTopicPreferences: (t: TopicPreference[]) => void;
    setEntitlements: (e: Entitlements | null) => void;
    setActiveSession: (s: DriveSession | null) => void;
  }
) {
  setters.setUser(data.user);
  setters.setProfile(data.profile);
  setters.setTopicPreferences(data.topicPreferences);
  setters.setEntitlements(data.entitlements);
  setters.setActiveSession(data.activeSession);
  if (data.profile?.preferredLanguage) {
    syncVoiceLanguageFromProfile(data.profile.preferredLanguage);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [topicPreferences, setTopicPreferences] = useState<TopicPreference[]>([]);
  const [entitlements, setEntitlements] = useState<Entitlements | null>(null);
  const [activeSession, setActiveSession] = useState<DriveSession | null>(null);
  const [loading, setLoading] = useState(true);

  const setters = { setUser, setProfile, setTopicPreferences, setEntitlements, setActiveSession };

  const refresh = useCallback(async (): Promise<MeResponse | null> => {
    try {
      const data = await api<MeResponse>('/api/me');
      applyMe(data, setters);
      return data;
    } catch {
      setToken(null);
      setUser(null);
      setProfile(null);
      setTopicPreferences([]);
      setEntitlements(null);
      setActiveSession(null);
      return null;
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(async (email: string, password: string): Promise<MeResponse> => {
    const data = await api<MeResponse & { token: string }>('/api/auth/session', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
    if (data.token) setToken(data.token);
    applyMe(data, setters);
    return data;
  }, []);

  const signup = useCallback(async (email: string, password: string, name: string): Promise<MeResponse> => {
    const data = await api<MeResponse & { token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password,
        name: name.trim(),
      }),
    });
    if (data.token) setToken(data.token);
    applyMe(data, setters);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/session', { method: 'DELETE' });
    } catch {
      /* ignore */
    }
    setToken(null);
    setUser(null);
    setProfile(null);
    setTopicPreferences([]);
    setEntitlements(null);
    setActiveSession(null);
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
