import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { FeedItem } from '@drivewave/shared';
import { api } from '../api/client';
import { Badge, BigButton, Card, LoadingScreen, ProgressBar, SegmentedControl } from '../components/Layout';
import {
  IconBookmark,
  IconChevronLeft,
  IconMic,
  IconPause,
  IconPlay,
  IconSkip,
} from '../components/Icons';
import { useSegmentTts } from '../hooks/useSegmentTts';
import { setTtsEngine, getBrowserVoiceLabel, ensureDefaultBrowserVoice, getVoiceLanguage, voiceLanguageLabel, type TtsEngine } from '../lib/vietnamese-tts';
import type { PreferredLanguage } from '@drivewave/shared';
import { useAuth } from '../context/AuthContext';

export function PlayerPage() {
  const { profile } = useAuth();
  const { sessionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [feed, setFeed] = useState<FeedItem[]>((location.state as { feed?: FeedItem[] })?.feed ?? []);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceText, setVoiceText] = useState('');
  const [status, setStatus] = useState('');
  const [ttsEngine, setTtsEngineState] = useState<TtsEngine>(() => ensureDefaultBrowserVoice());
  const [browserVoiceName, setBrowserVoiceName] = useState('');
  const progressRef = useRef(0);
  const advancingRef = useRef(false);
  const generatingRef = useRef(false);
  const stopRef = useRef<() => void>(() => {});
  const [regenerating, setRegenerating] = useState(false);
  const [feedRound, setFeedRound] = useState(1);
  const [feedLoaded, setFeedLoaded] = useState(() => Boolean((location.state as { feed?: FeedItem[] })?.feed?.length));
  const [loadError, setLoadError] = useState('');

  const current = feed[index];
  const speakText = current?.content?.transcriptText ?? current?.content?.summaryText ?? '';
  const voiceLang: PreferredLanguage =
    profile?.preferredLanguage === 'en' ? 'en' : getVoiceLanguage();
  const segmentKey = `${current?.id ?? index}-${current?.contentItemId ?? 'seg'}-${ttsEngine}-${voiceLang}`;

  const regenerateFeed = useCallback(async () => {
    if (!sessionId || generatingRef.current) return false;
    generatingRef.current = true;
    setRegenerating(true);
    setStatus('Đang tạo kịch bản mới...');
    stopRef.current();

    const nextRound = feedRound + 1;

    try {
      const data = await api<{ feed: FeedItem[] }>('/api/feed/generate', {
        method: 'POST',
        body: JSON.stringify({ sessionId, feedRound: nextRound }),
      });
      if (!data.feed?.length) {
        setStatus('Không tạo được kịch bản mới. Thử lại sau.');
        setPlaying(false);
        return false;
      }
      setFeed(data.feed);
      setIndex(0);
      setFeedRound(nextRound);
      setPlaying(true);
      setStatus('');
      return true;
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Không thể tạo kịch bản mới.');
      setPlaying(false);
      return false;
    } finally {
      generatingRef.current = false;
      setRegenerating(false);
    }
  }, [sessionId, feedRound]);

  const goNext = useCallback(async (eventType: 'skip' | 'complete' = 'complete') => {
    if (advancingRef.current || generatingRef.current) return;
    advancingRef.current = true;

    const item = feed[index];
    if (item?.contentItemId) {
      const apiEvent = eventType === 'skip' ? 'skip' : 'complete';
      await api('/api/content/skip', {
        method: 'POST',
        body: JSON.stringify({
          sessionId,
          contentItemId: item.contentItemId,
          positionSeconds: progressRef.current,
          eventType: apiEvent,
        }),
      }).catch(() => undefined);
    }

    if (index < feed.length - 1) {
      setIndex((i) => i + 1);
      setTimeout(() => {
        advancingRef.current = false;
      }, 300);
    } else {
      stopRef.current();
      setPlaying(false);
      await regenerateFeed();
      setTimeout(() => {
        advancingRef.current = false;
      }, 800);
    }
  }, [feed, index, sessionId, regenerateFeed]);

  const { audioRef, progress, duration, mode, stop, setProgress, setDuration, resume } = useSegmentTts({
    segmentKey,
    text: speakText,
    audioR2Key: current?.content?.audioR2Key,
    engine: ttsEngine,
    voiceLang,
    playing,
    onEnded: () => void goNext('complete'),
    onError: (msg) => setStatus(msg),
  });

  stopRef.current = stop;
  progressRef.current = progress;

  useEffect(() => {
    if (!feed.length && sessionId) {
      setLoadError('');
      api<{ feed: FeedItem[] }>(`/api/feed/current?sessionId=${sessionId}`)
        .then((d) => setFeed(d.feed ?? []))
        .catch((err) => setLoadError(err instanceof Error ? err.message : 'Không tải được radio.'))
        .finally(() => setFeedLoaded(true));
    }
  }, [feed.length, sessionId]);

  useEffect(() => {
    void getBrowserVoiceLabel(voiceLang).then(setBrowserVoiceName);
  }, [voiceLang]);

  function switchEngine(engine: TtsEngine) {
    setTtsEngine(engine);
    setTtsEngineState(engine);
    setStatus('');
  }

  const modeLabel =
    ttsEngine === 'browser'
      ? mode === 'browser'
        ? `${voiceLanguageLabel(voiceLang)}${browserVoiceName ? ` · ${browserVoiceName}` : ''}`
        : voiceLanguageLabel(voiceLang)
      : mode === 'server'
        ? 'Giọng AI · Priya'
        : mode === 'r2'
          ? 'Giọng AI · audio'
          : mode === 'idle'
            ? 'Đang tải giọng AI...'
            : 'Giọng AI';

  async function saveCurrent() {
    if (!current?.contentItemId) return;
    try {
      await api('/api/content/save', {
        method: 'POST',
        body: JSON.stringify({ sessionId, contentItemId: current.contentItemId }),
      });
      setStatus('Đã lưu.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Không lưu được.');
    }
  }

  async function sendVoice() {
    try {
      const data = await api<{ result: { action: string; message: string } }>('/api/voice-command', {
        method: 'POST',
        body: JSON.stringify({ command: voiceText, sessionId }),
      });
      setStatus(data.result.message);
      if (data.result.action === 'skip') await goNext('skip');
      if (data.result.action === 'save') await saveCurrent();
      if (data.result.action === 'end_session') {
        await api('/api/session/end', { method: 'POST', body: JSON.stringify({ sessionId }) });
        navigate('/drive');
      }
      setVoiceOpen(false);
      setVoiceText('');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Lệnh giọng nói thất bại.');
    }
  }

  if (!current && feedLoaded && !feed.length) {
    return (
      <div className="app-bg mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 px-6">
        <p className="text-center text-sm text-slate-400">
          {loadError || 'Phiên này không còn nội dung phát.'}
        </p>
        <Link to="/drive" className="rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950">
          Về trang lái xe
        </Link>
      </div>
    );
  }

  if (!current) {
    return (
      <LoadingScreen
        message={regenerating ? 'Đang tạo kịch bản mới...' : 'Đang tải radio...'}
      />
    );
  }

  const title = current.content?.title ?? 'DriveWave';
  const summary = current.content?.summaryText ?? current.reason;
  const nextUp = feed.slice(index + 1, index + 3);
  const progressPct = duration ? (progress / duration) * 100 : 0;

  return (
    <div className="app-bg mx-auto flex min-h-dvh max-w-lg flex-col">
      <audio
        ref={audioRef}
        className="hidden"
        onTimeUpdate={() => setProgress(Math.floor(audioRef.current?.currentTime ?? 0))}
        onLoadedMetadata={() => {
          const d = Math.ceil(audioRef.current?.duration ?? 0);
          if (d > 0 && Number.isFinite(d)) setDuration(d);
        }}
      />

      {/* Header */}
      <header className="safe-top flex items-center justify-between px-4 pt-4 pb-2">
        <Link
          to="/drive"
          onClick={stop}
          className="flex h-10 items-center gap-1 rounded-xl px-2 text-sm font-medium text-slate-400 transition active:scale-95 hover:text-white"
        >
          <IconChevronLeft className="h-4 w-4" />
          Thoát
        </Link>
        <Badge tone="brand">{current.segmentType}</Badge>
        <span className="w-20 text-right text-xs tabular-nums text-slate-500">
          {index + 1}/{feed.length}
          {feedRound > 1 && <span className="text-slate-600"> · v{feedRound}</span>}
        </span>
      </header>

      {/* Now playing hero */}
      <div className="px-4 pt-2">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-800/80 via-slate-900 to-slate-950 p-5 ring-1 ring-slate-700/50">
          <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-cyan-500/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-6 -left-6 h-24 w-24 rounded-full bg-indigo-500/10 blur-2xl" />

          {current.isSponsored && (
            <Badge tone="warn">Tài trợ · MVP</Badge>
          )}

          <h1 className="mt-2 text-xl font-bold leading-snug text-white sm:text-2xl">{title}</h1>
          <p className="mt-1.5 text-xs font-medium text-cyan-400/90">{current.reason}</p>
          <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-slate-400">{summary}</p>

          {/* Waveform visualizer (decorative) */}
          <div className="mt-5 flex h-8 items-end justify-center gap-[3px]">
            {Array.from({ length: 24 }).map((_, i) => (
              <div
                key={i}
                className={`w-[3px] rounded-full bg-gradient-to-t from-cyan-600 to-cyan-300 transition-all ${
                  playing ? 'animate-pulse-soft' : 'opacity-30'
                }`}
                style={{
                  height: `${20 + Math.abs(Math.sin(i * 0.8)) * 16 + (i % 3) * 4}%`,
                  animationDelay: `${i * 0.05}s`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Progress */}
      <div className="px-4 pt-5">
        <ProgressBar value={progressPct} />
        <div className="mt-2 flex justify-between text-[11px] tabular-nums text-slate-500">
          <span>{progress}s</span>
          <span className="text-slate-400">{playing ? modeLabel : 'Tạm dừng'}</span>
          <span>{duration}s</span>
        </div>
      </div>

      {/* Voice engine toggle */}
      <div className="px-4 pt-4">
        <SegmentedControl
          options={[
            { value: 'browser' as TtsEngine, label: '🇻🇳 Giọng Việt' },
            { value: 'ai' as TtsEngine, label: '🤖 Giọng AI' },
          ]}
          value={ttsEngine}
          onChange={switchEngine}
        />
        <p className="mt-2 text-center text-[11px] text-slate-500">
          {ttsEngine === 'browser'
            ? `Đọc bằng ${voiceLang === 'en' ? 'giọng English' : 'giọng tiếng Việt'} của thiết bị`
            : 'Giọng AI Cloudflare (Priya) · khác với giọng trình duyệt'}
        </p>
      </div>

      {status && (
        <p className="mx-4 mt-3 rounded-xl bg-cyan-500/10 px-3 py-2 text-center text-xs font-medium text-cyan-300">
          {status}
        </p>
      )}

      {/* Playback controls */}
      <div className="mt-auto px-4 pb-4 pt-6 safe-bottom">
        <div className="flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => void saveCurrent()}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800/80 text-slate-300 transition active:scale-95"
            aria-label="Lưu"
          >
            <IconBookmark />
          </button>

          <button
            type="button"
            onClick={() => {
              if (playing) {
                stop();
                setPlaying(false);
              } else {
                setPlaying(true);
                resume();
              }
            }}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-cyan-400 to-cyan-500 text-slate-950 shadow-xl shadow-cyan-500/30 transition active:scale-95"
            aria-label={playing ? 'Tạm dừng' : 'Phát'}
          >
            {playing ? <IconPause className="h-7 w-7" /> : <IconPlay className="h-7 w-7 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => void goNext('skip')}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800/80 text-slate-300 transition active:scale-95"
            aria-label="Bỏ qua"
          >
            <IconSkip />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setVoiceOpen((v) => !v)}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold transition active:scale-[0.98] ${
            voiceOpen
              ? 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30'
              : 'bg-slate-800/60 text-slate-300'
          }`}
        >
          <IconMic className="h-4 w-4" />
          Lệnh giọng nói
        </button>

        {voiceOpen && (
          <Card className="mt-3 space-y-3">
            <p className="text-xs text-slate-500">Thử: skip, lưu, tin tức, nhẹ hơn, thời tiết, kết thúc</p>
            <input
              className="field-input"
              value={voiceText}
              onChange={(e) => setVoiceText(e.target.value)}
              placeholder="Nói hoặc gõ lệnh..."
            />
            <BigButton onClick={() => void sendVoice()}>Gửi lệnh</BigButton>
          </Card>
        )}

        {/* Up next */}
        {nextUp.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-600">Tiếp theo</p>
            <div className="space-y-1.5">
              {nextUp.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl bg-slate-900/50 px-3 py-2.5 ring-1 ring-slate-800/80"
                >
                  <div className="h-8 w-1 shrink-0 rounded-full bg-cyan-500/40" />
                  <p className="truncate text-sm text-slate-400">{item.content?.title ?? item.segmentType}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
