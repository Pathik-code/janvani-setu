import type { LangCode } from '../types';
import { getPack } from '../i18n';

let activeAudio: HTMLAudioElement | null = null;

export function stopSpeaking(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Voice Output Engine:
 * 1. For fixed prompts with a `key`, attempts `/audio/{lang}/{key}.mp3` first.
 * 2. Otherwise (or if MP3 is missing), uses Web `speechSynthesis`.
 * 3. If the chosen language has no installed browser voice, falls back to `hi-IN`
 *    while the UI always shows the text on screen.
 */
export async function speakText(options: {
  lang: LangCode;
  text: string;
  audioKey?: string;
}): Promise<void> {
  const { lang, text, audioKey } = options;
  stopSpeaking();

  if (audioKey && typeof window !== 'undefined') {
    const url = `/audio/${lang}/${audioKey}.mp3`;
    const played = await tryPlayMp3(url);
    if (played) return;
  }

  speakWithSynthesis(lang, text);
}

async function tryPlayMp3(url: string): Promise<boolean> {
  try {
    const head = await fetch(url, { method: 'HEAD' });
    const contentType = head.headers.get('content-type') || '';
    if (!head.ok || !contentType.includes('audio')) {
      return false;
    }

    return await new Promise<boolean>((resolve) => {
      const audio = new Audio(url);
      activeAudio = audio;
      audio.onended = () => {
        activeAudio = null;
        resolve(true);
      };
      audio.onerror = () => {
        activeAudio = null;
        resolve(false);
      };
      audio.play().catch(() => {
        activeAudio = null;
        resolve(false);
      });
    });
  } catch {
    return false;
  }
}

function speakWithSynthesis(lang: LangCode, text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const pack = getPack(lang);
  const utterance = new SpeechSynthesisUtterance(text);

  const voices = window.speechSynthesis.getVoices();
  const preferredLocale = pack.speechLocale;
  const exactVoice = voices.find((v) =>
    v.lang.toLowerCase().startsWith(preferredLocale.toLowerCase())
  );
  const hindiFallback = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));

  if (exactVoice) {
    utterance.voice = exactVoice;
    utterance.lang = exactVoice.lang;
  } else if (hindiFallback) {
    utterance.voice = hindiFallback;
    utterance.lang = 'hi-IN';
  } else {
    utterance.lang = 'hi-IN';
  }

  utterance.rate = 0.95;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}
