import { useEffect, useState } from 'react';
import type { ContentItem } from '@drivewave/shared';
import { api } from '../api/client';
import { Badge, BigButton, Card, FieldLabel, Input, SectionTitle } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

export function AdminPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<ContentItem[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [analytics, setAnalytics] = useState<{ signups: number; driveSessions: number; feedsGenerated: number } | null>(null);
  const [tab, setTab] = useState<'content' | 'analytics'>('content');

  async function load() {
    const data = await api<{ items: ContentItem[] }>('/api/admin/content');
    setItems(data.items);
  }

  useEffect(() => {
    if (user?.role === 'admin') {
      void load();
      api<{ summary: { signups: number; driveSessions: number; feedsGenerated: number } }>('/api/admin/analytics')
        .then((d) => setAnalytics(d.summary))
        .catch(() => undefined);
    }
  }, [user]);

  if (user?.role !== 'admin') {
    return (
      <div className="app-bg mx-auto flex min-h-dvh max-w-lg items-center px-4">
        <Card className="w-full">
          <p className="text-rose-400">Chỉ tài khoản admin mới truy cập được console này.</p>
          <Link to="/drive" className="mt-4 inline-block text-sm font-medium text-cyan-400">
            ← Quay lại app
          </Link>
        </Card>
      </div>
    );
  }

  async function createItem() {
    await api('/api/admin/content', {
      method: 'POST',
      body: JSON.stringify({
        title,
        summaryText: summary,
        contentType: 'briefing',
        topicId: 'topic-news',
        durationSeconds: 90,
      }),
    });
    setTitle('');
    setSummary('');
    await load();
  }

  async function publish(id: string) {
    await api(`/api/admin/content/${id}/publish`, { method: 'POST' });
    await load();
  }

  return (
    <div className="app-bg mx-auto min-h-dvh max-w-4xl px-4 py-6 safe-top safe-bottom">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-cyan-400">Admin</p>
          <h1 className="text-xl font-bold">Console</h1>
        </div>
        <Link to="/drive" className="text-sm font-medium text-cyan-400">← App</Link>
      </div>

      <div className="mb-4 flex gap-2">
        <button type="button" onClick={() => setTab('content')} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === 'content' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800'}`}>Nội dung</button>
        <button type="button" onClick={() => setTab('analytics')} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === 'analytics' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800'}`}>Analytics</button>
      </div>

      {tab === 'analytics' && analytics && (
        <Card className="mb-4">
          <SectionTitle>Tổng quan</SectionTitle>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div><p className="text-2xl font-bold">{analytics.signups}</p><p className="text-xs text-slate-500">Đăng ký</p></div>
            <div><p className="text-2xl font-bold">{analytics.driveSessions}</p><p className="text-xs text-slate-500">Phiên lái</p></div>
            <div><p className="text-2xl font-bold">{analytics.feedsGenerated}</p><p className="text-xs text-slate-500">Feed</p></div>
          </div>
        </Card>
      )}

      {tab === 'content' && (
      <>
      <Card className="mb-4">
        <SectionTitle>Tạo nội dung</SectionTitle>
        <div className="grid gap-3">
          <label className="block">
            <FieldLabel>Tiêu đề</FieldLabel>
            <Input placeholder="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="block">
            <FieldLabel>Tóm tắt</FieldLabel>
            <Input placeholder="Tóm tắt" value={summary} onChange={(e) => setSummary(e.target.value)} />
          </label>
        </div>
        <div className="mt-4">
          <BigButton onClick={createItem}>Tạo bản nháp</BigButton>
        </div>
      </Card>

      <div className="space-y-2">
        {items.map((item) => (
          <Card key={item.id} className="!p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{item.title}</p>
                <div className="mt-1 flex gap-2">
                  <Badge>{item.contentType}</Badge>
                  <Badge tone={item.status === 'published' ? 'success' : 'default'}>{item.status}</Badge>
                </div>
              </div>
              {item.status !== 'published' && (
                <button
                  type="button"
                  className="shrink-0 rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300"
                  onClick={() => publish(item.id)}
                >
                  Publish
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>
      </>
      )}
    </div>
  );
}
