import { Link, useLocation } from 'react-router-dom';

const nav = [
  { to: '/drive', label: 'Lái xe' },
  { to: '/history', label: 'Lịch sử' },
  { to: '/premium', label: 'Gói' },
];

export function AppShell({ children, title }: { children: React.ReactNode; title?: string }) {
  const { pathname } = useLocation();
  const hideNav = pathname.startsWith('/player') || pathname === '/' || pathname.startsWith('/onboarding');

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <header className="safe-area-top px-5 pb-2 pt-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-sky-400">DriveWave</p>
            {title && <h1 className="text-2xl font-bold text-white">{title}</h1>}
          </div>
          <Link to="/preferences" className="driver-safe-btn rounded-2xl bg-slate-800 px-4 text-sm text-slate-200">
            Cài đặt
          </Link>
        </div>
      </header>
      <main className="flex-1 px-5 pb-28">{children}</main>
      {!hideNav && (
        <nav className="fixed bottom-0 left-0 right-0 mx-auto max-w-lg border-t border-slate-800 bg-slate-950/95 px-3 py-3 backdrop-blur">
          <div className="grid grid-cols-3 gap-2">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`driver-safe-btn flex items-center justify-center rounded-2xl ${
                  pathname.startsWith(item.to) ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

export function BigButton({
  children,
  onClick,
  variant = 'primary',
  className = '',
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  className?: string;
  disabled?: boolean;
}) {
  const styles =
    variant === 'primary'
      ? 'bg-sky-500 text-slate-950'
      : variant === 'danger'
        ? 'bg-rose-600 text-white'
        : 'bg-slate-800 text-slate-100';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`driver-safe-btn w-full rounded-3xl px-5 py-4 text-lg shadow-lg transition active:scale-[0.98] disabled:opacity-50 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-3xl border border-slate-800 bg-slate-900/80 p-5 ${className}`}>{children}</div>;
}
