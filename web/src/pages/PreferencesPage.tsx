import { useEffect, useState } from 'react';
import type { Topic } from '@drivewave/shared';
import { api } from '../api/client';
import { AppShell, BigButton, Card } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

export function PreferencesPage() {
  const { profile, topicPreferences, refresh } = useAuth();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [city, setCity] = useState(profile?.city ?? '');

  useEffect(() => {
    api<{ topics: Topic[] }>('/api/topics').then((d) => setTopics(d.topics));
    setSelected(new Set(topicPreferences.map((p) => p.topicId)));
  }, [topicPreferences]);

  useEffect(() => {
    setCity(profile?.city ?? '');
  }, [profile]);

  async function save() {
    await api('/api/me/profile', { method: 'PUT', body: JSON.stringify({ city }) });
    await api('/api/me/preferences', {
      method: 'PUT',
      body: JSON.stringify({
        topicPreferences: [...selected].map((topicId) => ({ topicId, weight: 1 })),
      }),
    });
    await refresh();
    alert('Đã lưu tuỳ chọn.');
  }

  return (
    <AppShell title="Tuỳ chọn">
      <div className="space-y-4">
        <Card>
          <label className="block">
            <span className="text-slate-400">Thành phố mặc định</span>
            <input
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </label>
        </Card>
        <Card>
          <p className="mb-3 text-slate-400">Chủ đề</p>
          {topics.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                const next = new Set(selected);
                if (next.has(t.id)) next.delete(t.id);
                else next.add(t.id);
                setSelected(next);
              }}
              className={`driver-safe-btn mb-2 w-full rounded-2xl px-4 text-left ${
                selected.has(t.id) ? 'bg-sky-500 text-slate-950' : 'bg-slate-800'
              }`}
            >
              {t.name}
            </button>
          ))}
        </Card>
        <BigButton onClick={save}>Lưu</BigButton>
      </div>
    </AppShell>
  );
}
