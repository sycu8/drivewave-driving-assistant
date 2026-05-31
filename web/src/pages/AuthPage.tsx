import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, BigButton, Card, FieldLabel, Input, SegmentedControl } from '../components/Layout';
import { IconWave } from '../components/Icons';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Tài xế', email: 'taixe@gmail.com', password: '12345678', emoji: '🚗' },
  { label: 'Admin', email: 'admin@gmail.com', password: '12345678', emoji: '⚙️' },
];

export function AuthPage() {
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError('Vui lòng nhập email và mật khẩu.');
      return;
    }
    if (password.length < 8) {
      setError('Mật khẩu tối thiểu 8 ký tự.');
      return;
    }
    if (mode === 'signup') {
      if (!name.trim()) {
        setError('Vui lòng nhập họ tên.');
        return;
      }
      if (password !== confirm) {
        setError('Mật khẩu xác nhận không khớp.');
        return;
      }
    }

    setLoading(true);
    try {
      const me =
        mode === 'login'
          ? await login(trimmedEmail, password)
          : await signup(trimmedEmail, password, name.trim());
      navigate(me.profile?.onboardingCompleted ? '/drive' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  }

  async function quickLogin(demoEmail: string, demoPassword: string) {
    setError('');
    setLoading(true);
    try {
      const me = await login(demoEmail, demoPassword);
      navigate(me.profile?.onboardingCompleted ? '/drive' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-bg mx-auto flex min-h-dvh max-w-lg flex-col px-4 py-8 safe-top safe-bottom">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 ring-1 ring-cyan-500/30">
          <IconWave className="h-10 w-10" />
        </div>
        <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-cyan-400">DriveWave</p>
        <h1 className="mt-2 text-2xl font-extrabold leading-tight text-white sm:text-3xl">
          Radio cá nhân<br />cho tài xế
        </h1>
        <p className="mt-2 max-w-xs text-sm text-slate-500">Nghe an toàn, rảnh tay trên mọi hành trình.</p>
      </div>

      <SegmentedControl
        options={[
          { value: 'login' as const, label: 'Đăng nhập' },
          { value: 'signup' as const, label: 'Đăng ký' },
        ]}
        value={mode}
        onChange={(v) => {
          setMode(v);
          setError('');
        }}
      />

      <Card className="mt-4">
        <form onSubmit={submit} className="space-y-4" noValidate>
          {mode === 'signup' && (
            <label className="block">
              <FieldLabel>Họ tên</FieldLabel>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nguyễn Văn A"
                autoComplete="name"
              />
            </label>
          )}
          <label className="block">
            <FieldLabel>Email</FieldLabel>
            <Input
              type="text"
              inputMode="email"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@gmail.com"
            />
          </label>
          <label className="block">
            <FieldLabel>Mật khẩu</FieldLabel>
            <Input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
            />
          </label>
          {mode === 'signup' && (
            <label className="block">
              <FieldLabel>Xác nhận mật khẩu</FieldLabel>
              <Input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          )}
          {error && <Alert>{error}</Alert>}
          <BigButton disabled={loading} type="submit">
            {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}
          </BigButton>
        </form>
      </Card>

      <Card className="mt-3">
        <p className="mb-3 text-xs font-medium text-slate-500">Tài khoản demo — bấm để vào nhanh</p>
        <div className="grid gap-2">
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.email}
              type="button"
              disabled={loading}
              onClick={() => quickLogin(a.email, a.password)}
              className="flex items-center gap-3 rounded-xl bg-slate-800/60 px-4 py-3 text-left transition active:scale-[0.98] disabled:opacity-50"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900/80 text-lg">
                {a.emoji}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-white">{a.label}</p>
                <p className="truncate text-xs text-slate-500">{a.email}</p>
              </div>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
