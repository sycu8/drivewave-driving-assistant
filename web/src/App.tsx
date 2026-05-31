import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { LoadingScreen } from './components/Layout';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DriveSetupPage } from './pages/DriveSetupPage';
import { PlayerPage } from './pages/PlayerPage';
import { HistoryPage } from './pages/HistoryPage';
import { PremiumPage } from './pages/PremiumPage';
import { PreferencesPage } from './pages/PreferencesPage';
import { AdminPage } from './pages/AdminPage';
import { PrivacyPage, TermsPage } from './pages/LegalPages';

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading, profile } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/" replace />;
  if (!profile?.onboardingCompleted && !window.location.pathname.startsWith('/onboarding')) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  const { user, loading } = useAuth();

  if (loading) return <LoadingScreen />;

  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/drive" replace /> : <AuthPage />} />
      <Route
        path="/onboarding"
        element={
          user ? <OnboardingPage /> : <Navigate to="/" replace />
        }
      />
      <Route
        path="/drive"
        element={
          <Protected>
            <DriveSetupPage />
          </Protected>
        }
      />
      <Route
        path="/player/:sessionId"
        element={
          <Protected>
            <PlayerPage />
          </Protected>
        }
      />
      <Route
        path="/history"
        element={
          <Protected>
            <HistoryPage />
          </Protected>
        }
      />
      <Route
        path="/premium"
        element={
          <Protected>
            <PremiumPage />
          </Protected>
        }
      />
      <Route
        path="/preferences"
        element={
          <Protected>
            <PreferencesPage />
          </Protected>
        }
      />
      <Route path="/admin" element={user ? <AdminPage /> : <Navigate to="/" replace />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
