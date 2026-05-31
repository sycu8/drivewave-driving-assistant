import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Topic, PreferredLanguage } from '@drivewave/shared';
import { api } from '../api/client';
import { AppShell, BigButton, Card, Chip, SectionTitle, SegmentedControl } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { LocationField } from '../components/LocationField';
import { useGeolocation } from '../hooks/useGeolocation';
import { previewVoice, setVoiceLanguage, voiceLanguageLabel } from '../lib/vietnamese-tts';

export function PreferencesPage() {
  const { profile, topicPreferences, refresh, logout, user } = useAuth();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const geo = useGeolocation({ initialCity: profile?.city ?? '', auto: false });
  const [voiceLang, setVoiceLang] = useState<PreferredLanguage>(
    profile?.preferredLanguage === 'en' ? 'en' : 'vi'
  );
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api<{ topics: Topic[] }>('/api/topics').then((d) => setTopics(d.topics));
    setSelected(new Set(topicPreferences.map((p) => p.topicId)));
  }, [topicPreferences]);

  useEffect(() => {
    if (profile?.city) geo.setCity(profile.city);
    setVoiceLang(profile?.preferredLanguage === 'en' ? 'en' : 'vi');
  }, [profile]);

  async function save() {
    setVoiceLanguage(voiceLang);
    await api('/api/me/profile', {
      method: 'PUT',
      body: JSON.stringify({ city: geo.city, preferredLanguage: voiceLang }),
    });
    await api('/api/me/preferences', {
      method: 'PUT',
      body: JSON.stringify({
        topicPreferences: [...selected].map((topicId) => ({ topicId, weight: 1 })),
      }),
    });
    await refresh();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <AppShell title="Cài đặt" subtitle={user?.name ?? user?.email} backTo="/drive">
      <div className="space-y-3">
        <Card>
          <SectionTitle>Khu vực</SectionTitle>
          <LocationField
            city={geo.city}
            onCityChange={geo.setCity}
            status={geo.status}
            message={geo.message}
            onDetect={geo.detect}
          />
        </Card>

        <Card>
          <SectionTitle>Giọng đọc</SectionTitle>
          <SegmentedControl
            options={[
              { value: 'vi' as PreferredLanguage, label: '🇻🇳 Tiếng Việt' },
              { value: 'en' as PreferredLanguage, label: '🇬🇧 English' },
            ]}
            value={voiceLang}
            onChange={setVoiceLang}
          />
          <button
            type="button"
            onClick={() => void previewVoice(voiceLang)}
            className="mt-3 w-full rounded-xl bg-slate-800/80 py-2.5 text-sm text-cyan-300"
          >
            Nghe thử {voiceLanguageLabel(voiceLang)}
          </button>
        </Card>

        <Card>
          <SectionTitle hint={`${selected.size} chủ đề đã chọn`}>Chủ đề yêu thích</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {topics.map((t) => (
              <Chip
                key={t.id}
                active={selected.has(t.id)}
                onClick={() => {
                  const next = new Set(selected);
                  if (next.has(t.id)) next.delete(t.id);
                  else next.add(t.id);
                  setSelected(next);
                }}
              >
                {t.name}
              </Chip>
            ))}
          </div>
        </Card>

        <BigButton onClick={save}>{saved ? '✓ Đã lưu!' : 'Lưu thay đổi'}</BigButton>

        <BigButton
          variant="secondary"
          onClick={() => void logout().then(() => (window.location.href = '/'))}
        >
          Đăng xuất
        </BigButton>

        <div className="flex justify-center gap-4 pt-2 text-xs text-slate-600">
          <Link to="/privacy" className="hover:text-slate-400">Quyền riêng tư</Link>
          <Link to="/terms" className="hover:text-slate-400">Điều khoản</Link>
        </div>
      </div>
    </AppShell>
  );
}
