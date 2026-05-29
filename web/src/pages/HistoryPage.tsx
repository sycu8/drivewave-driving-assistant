import { useEffect, useState } from 'react';
import type { ContentItem, ListenEvent } from '@drivewave/shared';
import { api } from '../api/client';
import { AppShell, Card } from '../components/Layout';

export function HistoryPage() {
  const [events, setEvents] = useState<ListenEvent[]>([]);
  const [items, setItems] = useState<ContentItem[]>([]);
  const [saved, setSaved] = useState<ContentItem[]>([]);

  useEffect(() => {
    api<{ events: ListenEvent[]; items: ContentItem[]; saved: ContentItem[] }>('/api/history').then((d) => {
      setEvents(d.events);
      setItems(d.items);
      setSaved(d.saved);
    });
  }, []);

  const itemMap = new Map(items.map((i) => [i.id, i]));

  return (
    <AppShell title="Lịch sử nghe">
      <div className="space-y-4">
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Đã lưu</h2>
          {saved.length === 0 && <p className="text-slate-500">Chưa có mục nào được lưu.</p>}
          {saved.map((s) => (
            <div key={s.id} className="border-t border-slate-800 py-3 first:border-0 first:pt-0">
              <p className="font-medium">{s.title}</p>
              <p className="text-sm text-slate-400">{s.summaryText}</p>
            </div>
          ))}
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-semibold">Sự kiện gần đây</h2>
          {events.slice(0, 20).map((e) => {
            const item = e.contentItemId ? itemMap.get(e.contentItemId) : null;
            return (
              <div key={e.id} className="border-t border-slate-800 py-3 first:border-0 first:pt-0">
                <p className="text-sm uppercase text-sky-400">{e.eventType}</p>
                <p className="font-medium">{item?.title ?? '—'}</p>
                <p className="text-xs text-slate-500">{new Date(e.createdAt).toLocaleString('vi-VN')}</p>
              </div>
            );
          })}
        </Card>
      </div>
    </AppShell>
  );
}
