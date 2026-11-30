import type { LangCode } from '../types';
import { getPack } from '../i18n';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

export function isBrowserSpeechSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export interface RecognitionController {
  stop: () => void;
}

/**
 * Starts browser Web Speech API with an 8-second silence timer.
 * Properly captures both final and interim transcripts without duplication,
 * and submits captured speech when the user taps Stop.
 */
export function startBrowserRecognition(options: {
  lang: LangCode;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onSilenceTimeout: () => void;
  onError: (msg: string) => void;
  onEnd?: () => void;
}): RecognitionController {
  const w = window as unknown as Record<string, new () => SpeechRecognitionInstance>;
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;

  if (!Ctor) {
    options.onError(
      'Browser Mic is not supported in this browser (use Chrome/Edge, or switch to Wispr Flow mode below).'
    );
    options.onEnd?.();
    return { stop: () => {} };
  }

  const recognition = new Ctor();
  recognition.lang = getPack(options.lang).speechLocale;
  recognition.interimResults = true;
  recognition.continuous = true;

  let latestTranscript = '';
  let gotAnySpeech = false;
  let timedOut = false;
  let submitted = false;

  const silenceTimer = window.setTimeout(() => {
    if (!gotAnySpeech && !submitted) {
      timedOut = true;
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      options.onSilenceTimeout();
    }
  }, 8000);

  recognition.onresult = (event) => {
    gotAnySpeech = true;
    window.clearTimeout(silenceTimer);

    let full = '';
    for (let i = 0; i < event.results.length; i++) {
      full += event.results[i][0].transcript + ' ';
    }
    latestTranscript = full.trim();
    if (latestTranscript) {
      options.onInterim?.(latestTranscript);
    }
  };

  recognition.onerror = (event) => {
    window.clearTimeout(silenceTimer);
    if (event.error === 'no-speech') {
      timedOut = true;
      options.onSilenceTimeout();
    } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      options.onError(
        'Microphone permission blocked. Allow mic access in browser address bar, or switch to Wispr Flow.'
      );
    } else if (event.error === 'network') {
      options.onError(
        'Browser speech service unavailable on this browser/network. Switch to Wispr Flow mode below.'
      );
    } else if (event.error !== 'aborted') {
      options.onError(`Mic error: ${event.error}`);
    }
  };

  recognition.onend = () => {
    window.clearTimeout(silenceTimer);
    if (!timedOut && !submitted && latestTranscript.trim()) {
      submitted = true;
      options.onFinal(latestTranscript.trim());
    }
    options.onEnd?.();
  };

  try {
    recognition.start();
  } catch (err) {
    window.clearTimeout(silenceTimer);
    options.onError(err instanceof Error ? err.message : 'Unable to start microphone');
    options.onEnd?.();
  }

  return {
    stop: () => {
      window.clearTimeout(silenceTimer);
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      if (!submitted && latestTranscript.trim()) {
        submitted = true;
        options.onFinal(latestTranscript.trim());
      }
    },
  };
}
