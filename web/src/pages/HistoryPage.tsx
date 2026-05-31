import { useEffect, useState } from 'react';
import type { ContentItem, ListenEvent } from '@drivewave/shared';
import { api } from '../api/client';
import { AppShell, Badge, Card, EmptyState, ListItem, SectionTitle } from '../components/Layout';

const eventLabels: Record<string, string> = {
  play: 'Đã phát',
  skip: 'Bỏ qua',
  save: 'Đã lưu',
  complete: 'Hoàn thành',
};

export function HistoryPage() {
  const [events, setEvents] = useState<ListenEvent[]>([]);
  const [items, setItems] = useState<ContentItem[]>([]);
  const [saved, setSaved] = useState<ContentItem[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api<{ events: ListenEvent[]; items: ContentItem[]; saved: ContentItem[] }>('/api/history')
      .then((d) => {
        setEvents(d.events ?? []);
        setItems(d.items ?? []);
        setSaved(d.saved ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Không tải lịch sử.'))
      .finally(() => setLoading(false));
  }, []);

  const itemMap = new Map(items.map((i) => [i.id, i]));

  return (
    <AppShell title="Lịch sử nghe" subtitle="Nội dung đã lưu & hoạt động gần đây">
      <div className="space-y-3">
        {error && (
          <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-center text-xs text-amber-300">{error}</p>
        )}
        {loading && !error ? (
          <p className="text-center text-sm text-slate-500">Đang tải...</p>
        ) : null}
        <Card glow={saved.length > 0}>
          <SectionTitle hint={`${saved.length} mục`}>Đã lưu</SectionTitle>
          {saved.length === 0 ? (
            <EmptyState title="Chưa có mục nào được lưu" hint="Bấm Lưu khi đang nghe để giữ lại nội dung" />
          ) : (
            saved.map((s) => (
              <ListItem key={s.id} title={s.title} subtitle={s.summaryText ?? undefined} />
            ))
          )}
        </Card>

        <Card>
          <SectionTitle hint="20 sự kiện mới nhất">Hoạt động gần đây</SectionTitle>
          {events.length === 0 ? (
            <EmptyState title="Chưa có hoạt động" hint="Bắt đầu một phiên lái để xem lịch sử" />
          ) : (
            events.slice(0, 20).map((e) => {
              const item = e.contentItemId ? itemMap.get(e.contentItemId) : null;
              return (
                <ListItem
                  key={e.id}
                  badge={
                    <Badge tone="brand">{eventLabels[e.eventType] ?? e.eventType}</Badge>
                  }
                  title={item?.title ?? '—'}
                  meta={new Date(e.createdAt).toLocaleString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                />
              );
            })
          )}
        </Card>
      </div>
    </AppShell>
  );
}
