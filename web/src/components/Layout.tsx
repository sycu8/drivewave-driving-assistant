import { Link, useLocation } from 'react-router-dom';
import { IconCrown, IconDrive, IconHistory } from './Icons';

const nav = [
  { to: '/drive', label: 'Lái xe', Icon: IconDrive },
  { to: '/history', label: 'Lịch sử', Icon: IconHistory },
  { to: '/premium', label: 'Gói', Icon: IconCrown },
];

export function LoadingScreen({ message = 'Đang tải DriveWave...' }: { message?: string }) {
  return (
    <div className="app-bg flex min-h-dvh flex-col items-center justify-center gap-4 px-6">
      <div className="relative flex h-16 w-16 items-center justify-center">
        <div className="absolute inset-0 animate-spin-slow rounded-full border-2 border-cyan-500/20 border-t-cyan-400" />
        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-cyan-400 to-indigo-500 opacity-80" />
      </div>
      <p className="text-sm font-medium text-slate-400">{message}</p>
    </div>
  );
}

export function AppShell({
  children,
  title,
  subtitle,
  backTo,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  backTo?: string;
}) {
  const { pathname } = useLocation();
  const hideNav = pathname.startsWith('/player') || pathname === '/' || pathname.startsWith('/onboarding');

  return (
    <div className="app-bg mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="safe-top sticky top-0 z-20 px-4 pb-3 pt-4">
        <div className="glass-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div className="min-w-0 flex-1">
            {backTo ? (
              <Link to={backTo} className="mb-0.5 flex items-center gap-1 text-xs font-medium text-cyan-400">
                ← Quay lại
              </Link>
            ) : (
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400/90">DriveWave</p>
            )}
            {title && <h1 className="truncate text-lg font-bold text-white">{title}</h1>}
            {subtitle && <p className="truncate text-xs text-slate-400">{subtitle}</p>}
          </div>
          <Link
            to="/preferences"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-800/80 text-slate-300 transition active:scale-95"
            aria-label="Cài đặt"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
            </svg>
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 pt-1">{children}</main>

      {!hideNav && (
        <nav className="glass-nav safe-bottom fixed bottom-0 left-0 right-0 z-30 mx-auto max-w-lg px-3 py-2">
          <div className="grid grid-cols-3 gap-1">
            {nav.map(({ to, label, Icon }) => {
              const active = pathname.startsWith(to);
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2.5 transition active:scale-95 ${
                    active
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? 'text-cyan-400' : ''}`} />
                  <span className={`text-[11px] font-semibold ${active ? 'text-cyan-300' : ''}`}>{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

export function Card({
  children,
  className = '',
  glow = false,
}: {
  children: React.ReactNode;
  className?: string;
  glow?: boolean;
}) {
  return (
    <div
      className={`glass-card rounded-2xl p-4 sm:p-5 ${glow ? 'ring-1 ring-cyan-500/20' : ''} ${className}`}
    >
      {children}
    </div>
  );
}

export function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-sm font-semibold text-white">{children}</h2>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500">{children}</span>;
}

export function Input({
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { className?: string }) {
  return <input className={`field-input ${className}`} {...props} />;
}

export function BigButton({
  children,
  onClick,
  variant = 'primary',
  className = '',
  disabled,
  type = 'button',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  className?: string;
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  const styles =
    variant === 'primary'
      ? 'bg-gradient-to-r from-cyan-500 to-cyan-400 text-slate-950 shadow-lg shadow-cyan-500/20'
      : variant === 'danger'
        ? 'bg-rose-600/90 text-white shadow-lg shadow-rose-600/20'
        : variant === 'ghost'
          ? 'bg-transparent text-slate-400 hover:text-slate-200'
          : 'bg-slate-800/90 text-slate-100 border border-slate-700/50';

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`driver-safe-btn w-full rounded-2xl px-5 py-3.5 transition active:scale-[0.98] disabled:opacity-45 ${styles} ${className}`}
    >
      {children}
    </button>
  );
}

export function Chip({
  children,
  active,
  onClick,
  emoji,
  className = '',
}: {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  emoji?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`driver-safe-btn flex items-center justify-center gap-1.5 rounded-xl px-3 transition active:scale-[0.97] ${
        active
          ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25'
          : 'bg-slate-800/80 text-slate-300 border border-slate-700/40'
      } ${className}`}
    >
      {emoji && <span className="text-base leading-none">{emoji}</span>}
      <span>{children}</span>
    </button>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-xl bg-slate-900/80 p-1 ring-1 ring-slate-700/50">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition ${
            value === opt.value
              ? 'bg-cyan-500 text-slate-950 shadow-sm'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function Badge({
  children,
  tone = 'default',
}: {
  children: React.ReactNode;
  tone?: 'default' | 'brand' | 'warn' | 'success';
}) {
  const tones = {
    default: 'bg-slate-800 text-slate-300',
    brand: 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/25',
    warn: 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/25',
    success: 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/25',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Alert({ children, tone = 'error' }: { children: React.ReactNode; tone?: 'error' | 'info' }) {
  const styles =
    tone === 'error'
      ? 'bg-rose-950/40 text-rose-300 ring-1 ring-rose-500/20'
      : 'bg-cyan-950/40 text-cyan-300 ring-1 ring-cyan-500/20';
  return <p className={`rounded-xl px-4 py-3 text-sm ${styles}`}>{children}</p>;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="py-8 text-center">
      <p className="text-sm font-medium text-slate-400">{title}</p>
      {hint && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
    </div>
  );
}

export function ListItem({
  title,
  subtitle,
  meta,
  badge,
}: {
  title: string;
  subtitle?: string;
  meta?: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="border-t border-slate-800/80 py-3.5 first:border-0 first:pt-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {badge}
          <p className="font-medium text-slate-100">{title}</p>
          {subtitle && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {meta && <span className="shrink-0 text-[10px] text-slate-600">{meta}</span>}
      </div>
    </div>
  );
}

export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-slate-800/80 ${className}`}>
      <div
        className="progress-shimmer h-full rounded-full transition-all duration-300"
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}
