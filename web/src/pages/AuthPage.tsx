import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { BigButton, Card } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export function AuthPage() {
  const { login, signup, refresh } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('driver@drivewave.local');
  const [password, setPassword] = useState('driver123');
  const [name, setName] = useState('Tài xế Demo');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') await login(email, password);
      else await signup(email, password, name);
      await refresh();
      const me = await api<{ profile: { onboardingCompleted: boolean } | null }>('/api/me');
      navigate(me.profile?.onboardingCompleted ? '/drive' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <p className="text-sm uppercase tracking-[0.25em] text-sky-400">DriveWave</p>
        <h1 className="mt-2 text-4xl font-bold">Radio cá nhân cho tài xế</h1>
        <p className="mt-3 text-slate-400">
          Nghe an toàn, rảnh tay — theo tuyến, tâm trạng và thời gian lái của bạn.
        </p>
      </div>

      <Card>
        <form onSubmit={submit} className="space-y-4">
          {mode === 'signup' && (
            <label className="block">
              <span className="mb-2 block text-sm text-slate-400">Họ tên</span>
              <input
                className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label className="block">
            <span className="mb-2 block text-sm text-slate-400">Email</span>
            <input
              type="email"
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm text-slate-400">Mật khẩu</span>
            <input
              type="password"
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="text-rose-400">{error}</p>}
          <BigButton disabled={loading}>{loading ? 'Đang xử lý...' : mode === 'login' ? 'Bắt đầu' : 'Tạo tài khoản'}</BigButton>
        </form>
        <button
          type="button"
          className="mt-4 w-full py-3 text-sky-400"
          onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
        >
          {mode === 'login' ? 'Chưa có tài khoản? Đăng ký' : 'Đã có tài khoản? Đăng nhập'}
        </button>
      </Card>

      <p className="mt-6 text-center text-xs text-slate-500">
        Demo: driver@drivewave.local / driver123 · Admin: admin@drivewave.local / admin123
      </p>
      <p className="mt-2 text-center text-xs text-amber-500/90">
        TODO: Cloudflare Turnstile, OAuth, production auth
      </p>
    </div>
  );
}
