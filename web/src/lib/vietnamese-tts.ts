/**
 * Browser TTS — giọng Việt hoặc tiếng Anh, tuỳ chọn giọng AI server.
 */

import type { PreferredLanguage } from '@drivewave/shared';

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;

const VOICE_LANG_KEY = 'dw_voice_lang';

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (voicesReady) return voicesReady;
  voicesReady = new Promise((resolve) => {
    const pick = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length) resolve(voices);
    };
    pick();
    window.speechSynthesis.onvoiceschanged = pick;
    setTimeout(() => resolve(window.speechSynthesis.getVoices()), 800);
  });
  return voicesReady;
}

export async function pickBrowserVoice(lang: PreferredLanguage): Promise<SpeechSynthesisVoice | null> {
  const voices = await loadVoices();
  if (lang === 'en') {
    const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    if (!en.length) return null;
    const preferred = [
      'Google US English',
      'Microsoft Zira',
      'Microsoft David',
      'Microsoft Aria',
      'Samantha',
      'Karen',
      'Daniel',
      'Google UK English Female',
    ];
    for (const name of preferred) {
      const found = en.find((v) => v.name.includes(name));
      if (found) return found;
    }
    return en.find((v) => v.lang.toLowerCase() === 'en-us') ?? en[0];
  }

  const vi = voices.filter((v) => v.lang.toLowerCase().startsWith('vi'));
  if (!vi.length) return null;
  const preferred = [
    'Google tiếng Việt',
    'Google Vietnamese',
    'Microsoft An',
    'Microsoft HoaiMy',
    'Microsoft Linh',
    'Google',
    'Microsoft',
  ];
  for (const name of preferred) {
    const found = vi.find((v) => v.name.includes(name));
    if (found) return found;
  }
  return vi.find((v) => v.localService) ?? vi[0];
}

export function getVoiceLanguage(): PreferredLanguage {
  try {
    const v = localStorage.getItem(VOICE_LANG_KEY);
    return v === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

export function setVoiceLanguage(lang: PreferredLanguage): void {
  try {
    localStorage.setItem(VOICE_LANG_KEY, lang);
  } catch {
    /* ignore */
  }
}

export function syncVoiceLanguageFromProfile(preferredLanguage?: string | null): PreferredLanguage {
  const lang: PreferredLanguage = preferredLanguage === 'en' ? 'en' : 'vi';
  setVoiceLanguage(lang);
  return lang;
}

export async function getBrowserVoiceLabel(lang = getVoiceLanguage()): Promise<string> {
  const voice = await pickBrowserVoice(lang);
  if (!voice) return lang === 'en' ? 'English (browser)' : 'Trình duyệt (vi-VN)';
  const short = voice.name.replace(/Microsoft /i, '').replace(/Google /i, '');
  return lang === 'en' ? short : short;
}

export function stopSpeaking(): void {
  window.speechSynthesis?.cancel();
}

export function speakWithBrowser(
  text: string,
  lang: PreferredLanguage = getVoiceLanguage(),
  options?: {
    onEnd?: () => void;
    onError?: () => void;
    rate?: number;
  }
): Promise<void> {
  return new Promise((resolve) => {
    if (!text.trim() || !window.speechSynthesis) {
      options?.onError?.();
      resolve();
      return;
    }

    stopSpeaking();

    void pickBrowserVoice(lang).then((voice) => {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === 'en' ? 'en-US' : 'vi-VN';
      utter.rate = options?.rate ?? (lang === 'en' ? 0.95 : 0.92);
      utter.pitch = 1;
      if (voice) utter.voice = voice;

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        options?.onEnd?.();
        resolve();
      };

      utter.onend = finish;
      utter.onerror = () => {
        options?.onError?.();
        finish();
      };

      window.speechSynthesis.speak(utter);
    });
  });
}

/** @deprecated use speakWithBrowser */
export const speakVietnamese = (text: string, options?: Parameters<typeof speakWithBrowser>[2]) =>
  speakWithBrowser(text, 'vi', options);

/** @deprecated use pickBrowserVoice('vi') */
export const pickVietnameseVoice = () => pickBrowserVoice('vi');

export async function previewVoice(lang: PreferredLanguage): Promise<void> {
  const sample =
    lang === 'en'
      ? 'Hello! DriveWave is ready for your trip.'
      : 'Xin chào! DriveWave sẵn sàng cho chuyến đi của bạn.';
  await speakWithBrowser(sample, lang);
}

export async function fetchServerTts(
  text: string,
  cacheId: string
): Promise<{ url: string; contentType: string } | null> {
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ text, cacheId, engine: 'ai' }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { url: string; contentType: string };
    return data.url ? data : null;
  } catch {
    return null;
  }
}

export type TtsEngine = 'browser' | 'ai';

const ENGINE_KEY = 'dw_tts_engine';

export function getTtsEngine(): TtsEngine {
  try {
    const v = localStorage.getItem(ENGINE_KEY);
    return v === 'ai' ? 'ai' : 'browser';
  } catch {
    return 'browser';
  }
}

export function setTtsEngine(engine: TtsEngine): void {
  try {
    localStorage.setItem(ENGINE_KEY, engine);
  } catch {
    /* ignore */
  }
}

export function ensureDefaultBrowserVoice(): TtsEngine {
  try {
    if (!localStorage.getItem(ENGINE_KEY)) {
      localStorage.setItem(ENGINE_KEY, 'browser');
    }
  } catch {
    /* ignore */
  }
  return getTtsEngine();
}

export function voiceLanguageLabel(lang: PreferredLanguage): string {
  return lang === 'en' ? '🇬🇧 English' : '🇻🇳 Tiếng Việt';
}
