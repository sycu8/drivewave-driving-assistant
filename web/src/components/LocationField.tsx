import { FieldLabel, Input } from './Layout';
import type { GeolocationStatus } from '../lib/geolocation';

interface LocationFieldProps {
  city: string;
  onCityChange: (city: string) => void;
  status: GeolocationStatus;
  message?: string;
  onDetect: () => void;
  detecting?: boolean;
}

function statusTone(status: GeolocationStatus): string {
  if (status === 'success') return 'text-emerald-400';
  if (status === 'denied' || status === 'error') return 'text-amber-300';
  if (status === 'loading') return 'text-cyan-300';
  return 'text-slate-500';
}

export function LocationField({
  city,
  onCityChange,
  status,
  message,
  onDetect,
  detecting,
}: LocationFieldProps) {
  const busy = detecting ?? status === 'loading';

  return (
    <div className="space-y-2">
      <FieldLabel>Thành phố / khu vực</FieldLabel>
      <div className="flex gap-2">
        <Input
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
          placeholder="VD: TP.HCM, Hà Nội..."
          className="flex-1"
        />
        <button
          type="button"
          onClick={() => void onDetect()}
          disabled={busy}
          className="shrink-0 rounded-xl bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-300 transition active:scale-[0.98] disabled:opacity-50"
          title="Dùng vị trí GPS hiện tại"
        >
          {busy ? '...' : '📍'}
        </button>
      </div>
      <button
        type="button"
        onClick={() => void onDetect()}
        disabled={busy}
        className="w-full rounded-xl border border-slate-700/80 bg-slate-800/40 py-2.5 text-sm font-medium text-slate-200 transition active:scale-[0.98] disabled:opacity-50"
      >
        {busy ? 'Đang xác định vị trí...' : 'Dùng vị trí hiện tại'}
      </button>
      {message ? <p className={`text-xs leading-relaxed ${statusTone(status)}`}>{message}</p> : null}
      {status === 'idle' ? (
        <p className="text-xs text-slate-500">
          DriveWave sẽ hỏi quyền truy cập vị trí để gợi ý thời tiết và giao thông phù hợp.
        </p>
      ) : null}
    </div>
  );
}
