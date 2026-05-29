import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FeedItem, Mood } from '@drivewave/shared';
import { api } from '../api/client';
import { AppShell, BigButton, Card } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const moods: { id: Mood; label: string }[] = [
  { id: 'calm', label: 'Bình tĩnh' },
  { id: 'focused', label: 'Tập trung' },
  { id: 'energetic', label: 'Năng lượng' },
  { id: 'news_heavy', label: 'Nhiều tin' },
  { id: 'light', label: 'Nhẹ nhàng' },
];

export function DriveSetupPage() {
  const { profile, entitlements } = useAuth();
  const navigate = useNavigate();
  const [city, setCity] = useState(profile?.city ?? 'TP.HCM');
  const [routeLabel, setRouteLabel] = useState('');
  const [mood, setMood] = useState<Mood>('calm');
  const [duration, setDuration] = useState(profile?.defaultDriveDurationMinutes ?? 30);
  const [loading, setLoading] = useState(false);

  async function startDrive() {
    setLoading(true);
    try {
      const data = await api<{ session: { id: string }; feed: FeedItem[] }>('/api/session/start', {
        method: 'POST',
        body: JSON.stringify({ city, routeLabel: routeLabel || undefined, mood, durationMinutes: duration }),
      });
      navigate(`/player/${data.session.id}`, { state: { feed: data.feed } });
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Không thể bắt đầu phiên');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Chuẩn bị lái">
      <div className="space-y-4">
        <Card>
          <label className="block space-y-2">
            <span className="text-slate-400">Thành phố / khu vực</span>
            <input
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>
          <label className="mt-4 block space-y-2">
            <span className="text-slate-400">Nhãn tuyến (tuỳ chọn)</span>
            <input
              placeholder="VD: Q1 → sân bay"
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
              value={routeLabel}
              onChange={(e) => setRouteLabel(e.target.value)}
            />
          </label>
        </Card>

        <Card>
          <p className="mb-3 text-slate-400">Tâm trạng</p>
          <div className="grid grid-cols-2 gap-2">
            {moods.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMood(m.id)}
                className={`driver-safe-btn rounded-2xl ${mood === m.id ? 'bg-sky-500 text-slate-950' : 'bg-slate-800'}`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <p className="mb-2 text-slate-400">Thời gian nghe (phút)</p>
          <input
            type="range"
            min={10}
            max={entitlements?.maxSessionMinutes ?? 45}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full accent-sky-500"
          />
          <p className="mt-2 text-2xl font-bold">{duration} phút</p>
          {entitlements?.adsEnabled && (
            <p className="mt-2 text-xs text-amber-400">Gói Free có thể có slot tài trợ mẫu.</p>
          )}
        </Card>

        <BigButton onClick={startDrive} disabled={loading}>
          {loading ? 'Đang tạo radio...' : 'Bắt đầu DriveWave'}
        </BigButton>
      </div>
    </AppShell>
  );
}
