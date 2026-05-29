import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { FeedItem } from '@drivewave/shared';
import { api } from '../api/client';
import { BigButton, Card } from '../components/Layout';

export function PlayerPage() {
  const { sessionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [feed, setFeed] = useState<FeedItem[]>((location.state as { feed?: FeedItem[] })?.feed ?? []);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [status, setStatus] = useState('');
  const timerRef = useRef<number | null>(null);

  const current = feed[index];

  useEffect(() => {
    if (!feed.length && sessionId) {
      api<{ feed: FeedItem[] }>(`/api/feed/current?sessionId=${sessionId}`).then((d) => setFeed(d.feed));
    }
  }, [feed.length, sessionId]);

  const duration = current?.content?.durationSeconds ?? 30;

  useEffect(() => {
    if (!playing || !current) return;
    timerRef.current = window.setInterval(() => {
      setProgress((p) => {
        if (p + 1 >= duration) {
          void goNext();
          return 0;
        }
        return p + 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, current, duration]);

  const nextUp = useMemo(() => feed.slice(index + 1, index + 3), [feed, index]);

  async function goNext() {
    if (current?.contentItemId) await api('/api/content/skip', {
      method: 'POST',
      body: JSON.stringify({ sessionId, contentItemId: current.contentItemId, positionSeconds: progress }),
    }).catch(() => undefined);
    if (index < feed.length - 1) {
      setIndex((i) => i + 1);
      setProgress(0);
    } else {
      setStatus('Đã hết playlist phiên này.');
      setPlaying(false);
    }
  }

  async function saveCurrent() {
    if (!current?.contentItemId) return;
    await api('/api/content/save', {
      method: 'POST',
      body: JSON.stringify({ sessionId, contentItemId: current.contentItemId }),
    });
    setStatus('Đã lưu.');
  }

  async function sendVoice() {
    const data = await api<{ result: { action: string; message: string; payload?: { mood?: string } } }>(
      '/api/voice-command',
      { method: 'POST', body: JSON.stringify({ command: voiceText, sessionId }) }
    );
    setStatus(data.result.message);
    if (data.result.action === 'skip') await goNext();
    if (data.result.action === 'save') await saveCurrent();
    if (data.result.action === 'end_session') {
      await api('/api/session/end', { method: 'POST', body: JSON.stringify({ sessionId }) });
      navigate('/drive');
    }
    setVoiceOpen(false);
    setVoiceText('');
  }

  if (!current) {
    return (
      <div className="mx-auto max-w-lg px-5 py-16 text-center">
        <p>Đang tải radio...</p>
      </div>
    );
  }

  const title = current.content?.title ?? 'DriveWave';
  const summary = current.content?.summaryText ?? current.reason;

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-slate-950 px-5 py-6">
      <div className="mb-4 flex items-center justify-between">
        <Link to="/drive" className="text-sky-400">
          ← Thoát
        </Link>
        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs uppercase tracking-wide text-slate-300">
          {current.segmentType}
        </span>
      </div>

      <Card className="flex-1">
        {current.isSponsored && (
          <p className="mb-2 text-xs font-semibold uppercase text-amber-400">Tài trợ · mẫu MVP</p>
        )}
        <h1 className="text-3xl font-bold leading-tight">{title}</h1>
        <p className="mt-3 text-sm text-sky-300">{current.reason}</p>
        <p className="mt-4 text-lg text-slate-300 line-clamp-4">{summary}</p>

        <div className="mt-8">
          <div className="h-3 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-sky-500 transition-all"
              style={{ width: `${Math.min(100, (progress / duration) * 100)}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-slate-500">
            {progress}s / {duration}s · {playing ? 'Đang phát (mô phỏng)' : 'Tạm dừng'}
          </p>
        </div>
      </Card>

      {status && <p className="mt-3 text-center text-sky-300">{status}</p>}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <BigButton
          variant="secondary"
          onClick={() => {
            setPlaying((p) => !p);
            if (sessionId && current?.contentItemId) {
              void api('/api/listen-events', {
                method: 'POST',
                body: JSON.stringify({
                  sessionId,
                  contentItemId: current.contentItemId,
                  eventType: playing ? 'pause' : 'play',
                  positionSeconds: progress,
                }),
              });
            }
          }}
        >
          {playing ? 'Tạm dừng' : 'Phát'}
        </BigButton>
        <BigButton onClick={goNext}>Bỏ qua</BigButton>
        <BigButton variant="secondary" onClick={saveCurrent}>
          Lưu
        </BigButton>
        <BigButton variant="secondary" onClick={() => setVoiceOpen(true)}>
          🎤 Giọng nói
        </BigButton>
      </div>

      {voiceOpen && (
        <Card className="mt-4 space-y-3">
          <p className="text-sm text-slate-400">Thử: skip, lưu lại, tin tức, nhẹ hơn, thời tiết, kết thúc</p>
          <input
            className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-4 text-lg"
            value={voiceText}
            onChange={(e) => setVoiceText(e.target.value)}
            placeholder="Nói hoặc gõ lệnh..."
          />
          <BigButton onClick={sendVoice}>Gửi lệnh</BigButton>
        </Card>
      )}

      <div className="mt-6">
        <p className="mb-2 text-sm uppercase tracking-wide text-slate-500">Tiếp theo</p>
        <div className="space-y-2">
          {nextUp.map((item) => (
            <div key={item.id} className="rounded-2xl bg-slate-900 px-4 py-3 text-sm text-slate-300">
              {item.content?.title ?? item.segmentType}
            </div>
          ))}
          {!nextUp.length && <p className="text-slate-500">Sắp hết phiên nghe.</p>}
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-slate-600">
        TODO: TTS/audio từ R2 · điều khiển giọng nói native · Web Speech API
      </p>
    </div>
  );
}
