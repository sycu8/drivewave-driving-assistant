import { useEffect, useState } from 'react';
import type { ContentItem } from '@drivewave/shared';
import { api } from '../api/client';
import { BigButton, Card } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

export function AdminPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<ContentItem[]>([]);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');

  async function load() {
    const data = await api<{ items: ContentItem[] }>('/api/admin/content');
    setItems(data.items);
  }

  useEffect(() => {
    if (user?.role === 'admin') void load();
  }, [user]);

  if (user?.role !== 'admin') {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <Card>
          <p className="text-rose-400">Chỉ tài khoản admin mới truy cập được console này.</p>
          <Link to="/drive" className="mt-4 inline-block text-sky-400">
            Quay lại app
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
    <div className="mx-auto min-h-dvh max-w-4xl bg-slate-950 px-6 py-8 text-slate-100">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-sky-400">Admin</p>
          <h1 className="text-2xl font-bold">Content Console</h1>
        </div>
        <Link to="/drive" className="text-sky-400">
          ← App
        </Link>
      </div>

      <Card className="mb-6 border-slate-700">
        <h2 className="mb-4 font-semibold">Tạo nội dung</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input
            placeholder="Tiêu đề"
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            placeholder="Tóm tắt"
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 md:col-span-2"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>
        <div className="mt-4 max-w-xs">
          <BigButton onClick={createItem}>Tạo bản nháp</BigButton>
        </div>
        <p className="mt-2 text-xs text-slate-500">TODO: Cloudflare Access / RBAC production admin auth</p>
      </Card>

      <div className="overflow-hidden rounded-2xl border border-slate-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-900 text-slate-400">
            <tr>
              <th className="px-4 py-3">Tiêu đề</th>
              <th className="px-4 py-3">Loại</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-slate-800">
                <td className="px-4 py-3">{item.title}</td>
                <td className="px-4 py-3">{item.contentType}</td>
                <td className="px-4 py-3">{item.status}</td>
                <td className="px-4 py-3">
                  {item.status !== 'published' && (
                    <button type="button" className="text-sky-400" onClick={() => publish(item.id)}>
                      Publish
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-slate-500">Campaign management: GET/POST /api/admin/campaigns (API ready)</p>
    </div>
  );
}
