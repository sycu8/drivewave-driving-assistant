import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DriverType, PreferredLanguage, Topic } from '@drivewave/shared';
import { api } from '../api/client';
import { AppShell, BigButton, Card, Chip, FieldLabel, Input, ProgressBar, SectionTitle, SegmentedControl } from '../components/Layout';
import { IconCheck } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { LocationField } from '../components/LocationField';
import { useGeolocation } from '../hooks/useGeolocation';
import { previewVoice, setVoiceLanguage, voiceLanguageLabel } from '../lib/vietnamese-tts';

const driverTypes: { id: DriverType; label: string; emoji: string }[] = [
  { id: 'commuter', label: 'Đi làm hàng ngày', emoji: '🏢' },
  { id: 'ride_hailing', label: 'Tài xế Grab / Be / Xanh SM', emoji: '🚕' },
  { id: 'taxi', label: 'Taxi truyền thống', emoji: '🚖' },
  { id: 'truck_logistics', label: 'Xe tải / logistics', emoji: '🚛' },
  { id: 'office_daily', label: 'Văn phòng lái xe mỗi ngày', emoji: '💼' },
];

const STEPS = ['Loại tài xế', 'Khu vực & giọng', 'Chủ đề'];

export function OnboardingPage() {
  const { profile, refresh } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [driverType, setDriverType] = useState<DriverType>('ride_hailing');
  const geo = useGeolocation({ initialCity: 'TP.HCM', auto: false });
  const [duration, setDuration] = useState(30);
  const [voiceLang, setVoiceLang] = useState<PreferredLanguage>('vi');
  const [previewing, setPreviewing] = useState(false);
  const step1GeoTried = useRef(false);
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

  useEffect(() => {
    if (step === 1 && !step1GeoTried.current) {
      step1GeoTried.current = true;
      void geo.detect();
    }
  }, [step, geo.detect]);

  async function tryPreview(lang: PreferredLanguage) {
    setPreviewing(true);
    await previewVoice(lang);
    setPreviewing(false);
  }

  async function finish() {
    setVoiceLanguage(voiceLang);
    await api('/api/me/profile', {
      method: 'PUT',
      body: JSON.stringify({
        driverType,
        city: geo.city,
        defaultDriveDurationMinutes: duration,
        preferredLanguage: voiceLang,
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
    <AppShell title="Thiết lập nhanh" subtitle={`Bước ${step + 1}/${STEPS.length} · ${STEPS[step]}`}>
      <ProgressBar value={((step + 1) / STEPS.length) * 100} className="mb-4" />

      <Card>
        {step === 0 && (
          <div className="space-y-2">
            <SectionTitle hint="Giúp DriveWave hiểu thói quen lái xe của bạn">Bạn lái xe chủ yếu theo kiểu nào?</SectionTitle>
            {driverTypes.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDriverType(d.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left transition active:scale-[0.98] ${
                  driverType === d.id
                    ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/25'
                    : 'bg-slate-800/60 text-slate-300'
                }`}
              >
                <span className="text-xl">{d.emoji}</span>
                <span className="flex-1 font-semibold">{d.label}</span>
                {driverType === d.id && <IconCheck className="h-4 w-4 shrink-0" />}
              </button>
            ))}
            <BigButton onClick={() => setStep(1)} className="mt-2">
              Tiếp tục
            </BigButton>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <SectionTitle>Thông tin cơ bản</SectionTitle>
            <LocationField
              city={geo.city}
              onCityChange={geo.setCity}
              status={geo.status}
              message={geo.message}
              onDetect={geo.detect}
            />
            <label className="block">
              <FieldLabel>Thời gian nghe mặc định (phút)</FieldLabel>
              <Input
                type="number"
                min={10}
                max={120}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </label>

            <div>
              <FieldLabel>Giọng đọc khi lái xe</FieldLabel>
              <SegmentedControl
                options={[
                  { value: 'vi' as PreferredLanguage, label: '🇻🇳 Tiếng Việt' },
                  { value: 'en' as PreferredLanguage, label: '🇬🇧 English' },
                ]}
                value={voiceLang}
                onChange={(v) => setVoiceLang(v)}
              />
              <p className="mt-2 text-xs text-slate-500">
                {voiceLang === 'en'
                  ? 'Nội dung đọc bằng giọng tiếng Anh của thiết bị'
                  : 'Nội dung đọc bằng giọng tiếng Việt của thiết bị'}
              </p>
              <button
                type="button"
                disabled={previewing}
                onClick={() => void tryPreview(voiceLang)}
                className="mt-3 w-full rounded-xl bg-slate-800/80 py-3 text-sm font-semibold text-cyan-300 transition active:scale-[0.98] disabled:opacity-50"
              >
                {previewing ? 'Đang phát thử...' : `Nghe thử ${voiceLanguageLabel(voiceLang)}`}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <BigButton variant="secondary" onClick={() => setStep(0)}>
                Quay lại
              </BigButton>
              <BigButton onClick={() => setStep(2)}>Tiếp tục</BigButton>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <SectionTitle hint="Chọn ít nhất 1 chủ đề">Chủ đề bạn muốn nghe</SectionTitle>
            <div className="flex flex-wrap gap-2">
              {topics.map((t) => {
                const active = selected.has(t.id);
                return (
                  <Chip
                    key={t.id}
                    active={active}
                    onClick={() => {
                      const next = new Set(selected);
                      if (active) next.delete(t.id);
                      else next.add(t.id);
                      setSelected(next);
                    }}
                  >
                    {t.name}
                  </Chip>
                );
              })}
            </div>
            <BigButton onClick={finish} disabled={selected.size === 0}>
              Hoàn tất
            </BigButton>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
