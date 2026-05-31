import { useCallback, useEffect, useRef, useState } from 'react';
import { mediaUrl } from '../api/client';
import { fetchServerTts, speakWithBrowser, stopSpeaking, type TtsEngine } from '../lib/vietnamese-tts';
import type { PreferredLanguage } from '@drivewave/shared';

export type TtsMode = 'r2' | 'server' | 'browser' | 'idle';

interface UseSegmentTtsOptions {
  segmentKey: string;
  text: string;
  audioR2Key?: string | null;
  engine: TtsEngine;
  voiceLang: PreferredLanguage;
  playing: boolean;
  onEnded: () => void;
  onError?: (message: string) => void;
}

export function useSegmentTts({
  segmentKey,
  text,
  audioR2Key,
  engine,
  voiceLang,
  playing,
  onEnded,
  onError,
}: UseSegmentTtsOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(30);
  const [mode, setMode] = useState<TtsMode>('idle');

  const onEndedRef = useRef(onEnded);
  const onErrorRef = useRef(onError);
  const advancedRef = useRef(false);
  const generationRef = useRef(0);

  onEndedRef.current = onEnded;
  onErrorRef.current = onError;

  const advanceOnce = useCallback(() => {
    if (advancedRef.current) return;
    advancedRef.current = true;
    onEndedRef.current();
  }, []);

  const stop = useCallback(() => {
    audioRef.current?.pause();
    stopSpeaking();
  }, []);

  const playBrowser = useCallback(async (gen: number) => {
    if (generationRef.current !== gen) return;
    setMode('browser');
    setProgress(0);
    const words = text.split(/\s+/).length;
    setDuration(Math.max(15, Math.ceil(words / 2.2)));

    const tick = window.setInterval(() => {
      if (generationRef.current !== gen) {
        clearInterval(tick);
        return;
      }
      setProgress((p) => p + 1);
    }, 1000);

    await speakWithBrowser(text, voiceLang, {
      rate: voiceLang === 'en' ? 0.95 : 0.92,
      onEnd: () => {
        clearInterval(tick);
        if (generationRef.current === gen) advanceOnce();
      },
      onError: () => {
        clearInterval(tick);
        onErrorRef.current?.(voiceLang === 'en' ? 'English voice unavailable.' : 'Giọng trình duyệt không khả dụng.');
        if (generationRef.current === gen) advanceOnce();
      },
    });
  }, [text, voiceLang, advanceOnce]);

  const playUrl = useCallback(
    (src: string, nextMode: TtsMode, gen: number, allowBrowserFallback: boolean) => {
      setMode(nextMode);
      setProgress(0);
      const el = audioRef.current;
      if (!el || generationRef.current !== gen) return;

      el.src = src;
      el.currentTime = 0;

      const onMeta = () => {
        const d = Math.ceil(el.duration);
        if (d > 0 && Number.isFinite(d)) setDuration(d);
        el.removeEventListener('loadedmetadata', onMeta);
      };
      el.addEventListener('loadedmetadata', onMeta);

      el.ontimeupdate = () => {
        if (generationRef.current === gen) {
          setProgress(Math.floor(el.currentTime));
        }
      };

      el.onended = () => {
        if (generationRef.current === gen) advanceOnce();
      };

      void el.play().catch(() => {
        if (generationRef.current !== gen) return;
        if (allowBrowserFallback) {
          void playBrowser(gen);
        } else {
          onErrorRef.current?.('Không phát được giọng AI. Thử lại hoặc chuyển sang Giọng Việt.');
          advanceOnce();
        }
      });
    },
    [playBrowser, advanceOnce]
  );

  useEffect(() => {
    const gen = ++generationRef.current;
    advancedRef.current = false;
    stop();
    setProgress(0);
    setMode('idle');

    if (!playing || !text.trim()) return;

    // Giọng Việt (trình duyệt): luôn dùng speechSynthesis, bỏ qua R2/server
    if (engine === 'browser') {
      void playBrowser(gen);
      return () => {
        if (generationRef.current === gen) stop();
      };
    }

    // Giọng AI: R2 → server TTS, không fallback sang trình duyệt
    void (async () => {
      const r2 = audioR2Key ? mediaUrl(audioR2Key) : null;
      if (r2) {
        playUrl(r2, 'r2', gen, false);
        return;
      }

      const server = await fetchServerTts(text, segmentKey);
      if (generationRef.current !== gen) return;

      if (server?.url) {
        playUrl(server.url, 'server', gen, false);
      } else {
        onErrorRef.current?.('Giọng AI tạm không khả dụng. Chuyển sang Giọng Việt để tiếp tục.');
        setMode('idle');
      }
    })();

    return () => {
      if (generationRef.current === gen) stop();
    };
  }, [segmentKey, text, audioR2Key, engine, voiceLang, playing, stop, playUrl, playBrowser]);

  return {
    audioRef,
    progress,
    duration,
    mode,
    stop,
    setProgress,
    setDuration,
    resume: () => {
      advancedRef.current = false;
      if (engine === 'browser' || mode === 'browser') {
        void playBrowser(generationRef.current);
      } else {
        void audioRef.current?.play();
      }
    },
  };
}
