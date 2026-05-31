import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { FeedItem, Mood } from '@drivewave/shared';
import { api } from '../api/client';
import { LocationField } from '../components/LocationField';
import { AppShell, BigButton, Card, Chip, FieldLabel, Input, SectionTitle } from '../components/Layout';
import { useGeolocation } from '../hooks/useGeolocation';
import { useAuth } from '../context/AuthContext';

const moods: { id: Mood; label: string; emoji: string }[] = [
  { id: 'calm', label: 'Bình tĩnh', emoji: '😌' },
  { id: 'focused', label: 'Tập trung', emoji: '🎯' },
  { id: 'energetic', label: 'Năng lượng', emoji: '⚡' },
  { id: 'news_heavy', label: 'Nhiều tin', emoji: '📰' },
  { id: 'light', label: 'Nhẹ nhàng', emoji: '🎵' },
];

export function DriveSetupPage() {
  const { profile, entitlements, user, activeSession, refresh } = useAuth();
  const navigate = useNavigate();
  const geo = useGeolocation({ initialCity: profile?.city ?? 'TP.HCM', auto: true });
  const [routeLabel, setRouteLabel] = useState('');
  const [mood, setMood] = useState<Mood>('calm');
  const [duration, setDuration] = useState(profile?.defaultDriveDurationMinutes ?? 30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function startDrive() {
    const city = geo.city.trim() || profile?.city?.trim() || 'TP.HCM';
    if (!city) {
      setError('Vui lòng nhập thành phố hoặc bật định vị.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const data = await api<{ session: { id: string }; feed: FeedItem[] }>('/api/session/start', {
        method: 'POST',
        body: JSON.stringify({
          city,
          routeLabel: routeLabel || undefined,
          mood,
          durationMinutes: duration,
        }),
      });
      navigate(`/player/${data.session.id}`, { state: { feed: data.feed } });
      void refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Không thể bắt đầu phiên');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AppShell title="Chuẩn bị lái" subtitle={`Xin chào, ${user?.name ?? 'tài xế'}`}>
      <div className="space-y-3">
        {activeSession && (
          <Card className="ring-1 ring-cyan-500/30">
            <p className="text-sm font-semibold text-white">Phiên đang chạy</p>
            <p className="mt-1 text-xs text-slate-400">
              {activeSession.city ?? 'DriveWave'} · {activeSession.mood}
            </p>
            <Link
              to={`/player/${activeSession.id}`}
              className="mt-3 flex w-full items-center justify-center rounded-xl bg-cyan-500/15 py-2.5 text-sm font-semibold text-cyan-300"
            >
              ▶ Tiếp tục nghe
            </Link>
          </Card>
        )}

        {error && (
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-300">{error}</p>
        )}
        <Card>
          <SectionTitle hint="DriveWave sẽ cá nhân hoá nội dung theo khu vực">Vị trí & tuyến</SectionTitle>
          <LocationField
            city={geo.city}
            onCityChange={geo.setCity}
            status={geo.status}
            message={geo.message}
            onDetect={geo.detect}
          />
          <label className="mt-3 block">
            <FieldLabel>Nhãn tuyến (tuỳ chọn)</FieldLabel>
            <Input
              placeholder="VD: Q1 → sân bay"
              value={routeLabel}
              onChange={(e) => setRouteLabel(e.target.value)}
            />
          </label>
        </Card>

        <Card>
          <SectionTitle hint="Chọn tâm trạng phù hợp với chuyến đi">Tâm trạng</SectionTitle>
          <div className="grid grid-cols-2 gap-2">
            {moods.map((m) => (
              <Chip key={m.id} emoji={m.emoji} active={mood === m.id} onClick={() => setMood(m.id)}>
                {m.label}
              </Chip>
            ))}
          </div>
        </Card>

        <Card>
          <SectionTitle>Thời gian nghe</SectionTitle>
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-extrabold tabular-nums text-white">{duration}</p>
              <p className="text-xs text-slate-500">phút</p>
            </div>
            <p className="text-right text-xs text-slate-500">
              Tối đa {entitlements?.maxSessionMinutes ?? 60} phút
            </p>
          </div>
          <input
            type="range"
            min={10}
            max={entitlements?.maxSessionMinutes ?? 60}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="range-brand mt-4"
          />
          {entitlements?.adsEnabled && (
            <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300/90">
              Gói Free có thể có slot tài trợ mẫu.
            </p>
          )}
        </Card>

        <BigButton onClick={startDrive} disabled={loading} className="!py-4 text-base">
          {loading ? 'Đang tạo radio...' : '▶ Bắt đầu DriveWave'}
        </BigButton>
      </div>
    </AppShell>
  );
}
