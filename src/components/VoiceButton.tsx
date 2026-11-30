import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Send, Sparkles, Square } from 'lucide-react';
import type { LangCode, VoiceInputMode } from '../types';
import { getPack } from '../i18n';
import {
  isBrowserSpeechSupported,
  startBrowserRecognition,
  type RecognitionController,
} from '../utils/recognition';
import { speakText } from '../utils/speech';

interface Props {
  lang: LangCode;
  voiceMode: VoiceInputMode;
  disabled?: boolean;
  placeholder?: string;
  onResult: (transcript: string) => void;
  onSilenceFallback?: () => void;
}

/**
 * The ONE big voice button per screen with 3 clear states:
 * 1. Idle: "Start" (orange)
 * 2. Recording: "Stop" (red pulsing) — stops recording immediately when tapped
 * 3. Processing: "Processing..." (spinner while AI responds)
 */
export function VoiceButton({
  lang,
  voiceMode,
  disabled,
  placeholder,
  onResult,
  onSilenceFallback,
}: Props) {
  const pack = getPack(lang);
  const [activeMode, setActiveMode] = useState<VoiceInputMode>(voiceMode);
  const [listening, setListening] = useState(false);
  const [draft, setDraft] = useState('');
  const [autoSendPending, setAutoSendPending] = useState(false);
  const [silenceCount, setSilenceCount] = useState(0);
  const [statusError, setStatusError] = useState<string | null>(null);

  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const recRef = useRef<RecognitionController | null>(null);
  const wisprSilenceTimerRef = useRef<number | null>(null);
  const autoSendTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setActiveMode(voiceMode);
  }, [voiceMode]);

  useEffect(() => {
    return () => {
      recRef.current?.stop();
      if (wisprSilenceTimerRef.current) window.clearTimeout(wisprSilenceTimerRef.current);
      if (autoSendTimerRef.current) window.clearTimeout(autoSendTimerRef.current);
    };
  }, []);

  const clearTimers = () => {
    if (wisprSilenceTimerRef.current) window.clearTimeout(wisprSilenceTimerRef.current);
    if (autoSendTimerRef.current) window.clearTimeout(autoSendTimerRef.current);
    setAutoSendPending(false);
  };

  const submitText = (raw: string) => {
    const clean = raw.trim();
    if (!clean || disabled) return;
    clearTimers();
    setListening(false);
    setSilenceCount(0);
    setDraft('');
    onResult(clean);
  };

  const handleSilence = () => {
    setListening(false);
    setSilenceCount((prev) => {
      const next = prev + 1;
      speakText({ lang, text: pack.silenceRetry });
      if (next >= 2) {
        onSilenceFallback?.();
      }
      return next;
    });
  };

  const startMicMode = () => {
    if (!isBrowserSpeechSupported()) {
      setStatusError(
        'Browser Mic is not supported in this browser. Switched to Wispr Flow — hold your Wispr hotkey & speak.'
      );
      setActiveMode('wispr');
      inputRef.current?.focus();
      return;
    }

    setDraft('');
    setListening(true);
    recRef.current = startBrowserRecognition({
      lang,
      onInterim: (text) => setDraft(text),
      onFinal: (text) => submitText(text),
      onSilenceTimeout: handleSilence,
      onError: (msg) => {
        setListening(false);
        setStatusError(msg);
      },
      onEnd: () => setListening(false),
    });
  };

  const handleBigButtonClick = () => {
    if (disabled) return;
    setStatusError(null);

    if (activeMode === 'browser') {
      if (listening) {
        // Immediately stop recording and send captured text for AI processing
        setListening(false);
        recRef.current?.stop();
        return;
      }
      startMicMode();
      return;
    }

    // Wispr Flow mode
    if (listening) {
      setListening(false);
      if (draft.trim()) {
        submitText(draft);
      } else {
        clearTimers();
      }
      return;
    }

    inputRef.current?.focus();
    setListening(true);
    if (wisprSilenceTimerRef.current) window.clearTimeout(wisprSilenceTimerRef.current);
    wisprSilenceTimerRef.current = window.setTimeout(() => {
      if (!inputRef.current?.value.trim()) {
        handleSilence();
      }
    }, 8000);
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (wisprSilenceTimerRef.current) window.clearTimeout(wisprSilenceTimerRef.current);
    if (autoSendTimerRef.current) window.clearTimeout(autoSendTimerRef.current);

    if (activeMode === 'wispr' && val.trim().length >= 2 && !disabled) {
      setAutoSendPending(true);
      autoSendTimerRef.current = window.setTimeout(() => {
        submitText(val);
      }, 1800);
    } else {
      setAutoSendPending(false);
    }
  };

  const isProcessing = Boolean(disabled);

  return (
    <div className="flex flex-col items-center gap-3">
      {/* ONE BIG VOICE BUTTON: Start -> Stop -> Processing */}
      <button
        type="button"
        disabled={isProcessing}
        onClick={handleBigButtonClick}
        className={`flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 text-white shadow-xl transition-transform active:scale-95 ${
          isProcessing
            ? 'border-blue-200 bg-blue-600 cursor-wait'
            : listening
              ? 'voice-pulse border-red-200 bg-red-600'
              : 'border-orange-200 bg-brand-500 hover:bg-brand-600'
        }`}
        aria-label={isProcessing ? 'Processing' : listening ? 'Stop recording' : 'Start recording'}
      >
        {isProcessing ? (
          <>
            <Loader2 className="h-10 w-10 animate-spin" />
            <span className="mt-1 text-xs font-extrabold">Processing...</span>
          </>
        ) : listening ? (
          <>
            <Square className="h-9 w-9 fill-white" />
            <span className="mt-1 text-xs font-extrabold">Stop</span>
          </>
        ) : (
          <>
            <Mic className="h-11 w-11" />
            <span className="mt-1 text-xs font-extrabold">Start</span>
          </>
        )}
      </button>

      {/* Clear Recording / Processing Banner */}
      {isProcessing && (
        <div className="flex items-center gap-2 rounded-full bg-blue-100 px-4 py-1.5 text-xs font-extrabold text-blue-900">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Processing your answer with AI...
        </div>
      )}
      {!isProcessing && listening && (
        <div className="flex items-center gap-2 rounded-full bg-red-100 px-4 py-1.5 text-xs font-extrabold text-red-800">
          <span className="h-2.5 w-2.5 animate-ping rounded-full bg-red-600" />
          {activeMode === 'browser'
            ? 'Recording... Tap Stop when finished'
            : 'Recording (Wispr Flow)... Speak & tap Stop'}
        </div>
      )}

      {/* Quick 1-Tap Mode Switcher */}
      <div className="inline-flex rounded-full bg-stone-200 p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            recRef.current?.stop();
            clearTimers();
            setListening(false);
            setStatusError(null);
            setActiveMode('browser');
          }}
          className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${
            activeMode === 'browser'
              ? 'bg-white text-brand-700 shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Mic className="h-3 w-3" />
          Browser Mic
        </button>
        <button
          type="button"
          onClick={() => {
            recRef.current?.stop();
            clearTimers();
            setListening(false);
            setStatusError(null);
            setActiveMode('wispr');
          }}
          className={`flex items-center gap-1 rounded-full px-3 py-1 transition ${
            activeMode === 'wispr'
              ? 'bg-white text-brand-700 shadow-sm'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          Wispr Flow
        </button>
      </div>

      {/* Dictation / Live Chat Box */}
      <div
        className={`w-full rounded-2xl border-2 bg-white p-2.5 shadow-sm transition ${
          listening
            ? 'border-red-400 ring-4 ring-red-100'
            : 'border-stone-300 focus-within:border-brand-500'
        }`}
      >
        <textarea
          ref={inputRef}
          rows={2}
          value={draft}
          onChange={(e) => handleDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submitText(draft);
            }
          }}
          placeholder={
            placeholder ||
            (activeMode === 'wispr'
              ? `${pack.wisprHint} (hold Wispr Flow hotkey & speak)`
              : 'Tap Start above to record, or type here...')
          }
          className="w-full resize-none bg-transparent text-base text-stone-900 placeholder:text-stone-400 focus:outline-none"
        />
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-brand-700">
            {isProcessing
              ? 'Processing...'
              : autoSendPending
                ? 'Sending to AI...'
                : silenceCount >= 1
                  ? pack.silenceRetry
                  : ''}
          </span>
          <button
            type="button"
            disabled={!draft.trim() || isProcessing}
            onClick={() => submitText(draft)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-trust-600 px-4 py-2 text-sm font-bold text-white shadow hover:bg-trust-700 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
            {pack.submitSpoken}
          </button>
        </div>
      </div>

      {statusError && (
        <p className="w-full rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-900">
          {statusError}
        </p>
      )}
    </div>
  );
}
