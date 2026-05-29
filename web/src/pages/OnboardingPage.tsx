import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DriverType, Topic } from '@drivewave/shared';
import { api } from '../api/client';
import { AppShell, BigButton, Card } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

const driverTypes: { id: DriverType; label: string }[] = [
  { id: 'commuter', label: 'Đi làm hàng ngày' },
  { id: 'ride_hailing', label: 'Tài xế Grab / Be / Xanh SM' },
  { id: 'taxi', label: 'Taxi truyền thống' },
  { id: 'truck_logistics', label: 'Xe tải / logistics' },
  { id: 'office_daily', label: 'Văn phòng lái xe mỗi ngày' },
];

export function OnboardingPage() {
  const { profile, refresh } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [driverType, setDriverType] = useState<DriverType>('ride_hailing');
  const [city, setCity] = useState('TP.HCM');
  const [duration, setDuration] = useState(30);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    api<{ topics: Topic[] }>('/api/topics').then((d) => {
      setTopics(d.topics);
      setSelected(new Set(d.topics.slice(0, 3).map((t) => t.id)));
    });
  }, []);

  useEffect(() => {
    if (profile?.onboardingCompleted) navigate('/drive', { replace: true });
  }, [profile, navigate]);

  async function finish() {
    await api('/api/me/profile', {
      method: 'PUT',
      body: JSON.stringify({
        driverType,
        city,
        defaultDriveDurationMinutes: duration,
        onboardingCompleted: true,
      }),
    });
    await api('/api/me/preferences', {
      method: 'PUT',
      body: JSON.stringify({
        topicPreferences: [...selected].map((topicId) => ({ topicId, weight: 1 })),
      }),
    });
    await refresh();
    navigate('/drive', { replace: true });
  }

  return (
    <AppShell title="Thiết lập nhanh">
      <Card>
        {step === 0 && (
          <div className="space-y-3">
            <p className="text-slate-400">Bạn lái xe chủ yếu theo kiểu nào?</p>
            {driverTypes.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDriverType(d.id)}
                className={`driver-safe-btn w-full rounded-2xl px-4 text-left ${
                  driverType === d.id ? 'bg-sky-500 text-slate-950' : 'bg-slate-800'
                }`}
              >
                {d.label}
              </button>
            ))}
            <BigButton onClick={() => setStep(1)}>Tiếp tục</BigButton>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <label className="block">
              <span className="text-slate-400">Thành phố chính</span>
              <input
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </label>
            <label className="block">
              <span className="text-slate-400">Thời gian nghe mặc định (phút)</span>
              <input
                type="number"
                min={10}
                max={120}
                className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </label>
            <div className="flex gap-3">
              <BigButton variant="secondary" onClick={() => setStep(0)}>
                Quay lại
              </BigButton>
              <BigButton onClick={() => setStep(2)}>Tiếp tục</BigButton>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-3">
            <p className="text-slate-400">Chọn chủ đề bạn muốn nghe</p>
            {topics.map((t) => {
              const active = selected.has(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    const next = new Set(selected);
                    if (active) next.delete(t.id);
                    else next.add(t.id);
                    setSelected(next);
                  }}
                  className={`driver-safe-btn w-full rounded-2xl px-4 text-left ${
                    active ? 'bg-sky-500 text-slate-950' : 'bg-slate-800'
                  }`}
                >
                  {t.name}
                </button>
              );
            })}
            <BigButton onClick={finish}>Hoàn tất</BigButton>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
