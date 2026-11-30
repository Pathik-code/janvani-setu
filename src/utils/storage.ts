import type { SessionState } from '../types';

const STORAGE_KEY = 'janvani_setu_session_v1';

function defaultVoiceMode(): 'wispr' | 'browser' {
  if (typeof window === 'undefined') return 'wispr';
  const w = window as unknown as Record<string, unknown>;
  return w.SpeechRecognition || w.webkitSpeechRecognition ? 'browser' : 'wispr';
}

export function createInitialSession(): SessionState {
  return {
    step: 1,
    lang: 'hi',
    problemText: '',
    schemeId: null,
    route: null,
    fields: {},
    paperImageDataUrl: null,
    paperFields: [],
    confirmationNumber: null,
    settings: {
      voiceMode: defaultVoiceMode(),
      aiProvider: 'auto',
      aiModel: '',
    },
  };
}

/**
 * Privacy rule: sessionStorage ONLY (never localStorage or server DB).
 */
export function loadSession(): SessionState {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSession();
    const parsed = JSON.parse(raw) as Partial<SessionState>;
    return {
      ...createInitialSession(),
      ...parsed,
      settings: {
        ...createInitialSession().settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createInitialSession();
  }
}

export function saveSession(state: SessionState): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors (e.g. very large uploaded photo)
  }
}

/**
 * "Naya form" button wipes everything from sessionStorage.
 */
export function wipeSession(): SessionState {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return createInitialSession();
}
