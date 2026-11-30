import { useEffect, useState } from 'react';
import { X, Mic, Cpu, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AIProvider, AppSettings, VoiceInputMode } from '../types';
import { fetchProviderStatus, type ProviderStatusResponse } from '../services/aiClient';

interface Props {
  open: boolean;
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  onClose: () => void;
}

const DEFAULT_MODELS: Record<Exclude<AIProvider, 'auto'>, string[]> = {
  gemini: ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-2.5-flash'],
  openai: ['gpt-4o-mini', 'gpt-4o'],
  claude: [
    'claude-sonnet-5-5',
    'claude-haiku-5-5',
    'claude-sonnet-4-6',
    'claude-sonnet-4-5-20250929',
  ],
};

export function SettingsModal({ open, settings, onChange, onClose }: Props) {
  const [status, setStatus] = useState<ProviderStatusResponse | null>(null);

  useEffect(() => {
    if (open) {
      fetchProviderStatus().then(setStatus);
    }
  }, [open]);

  if (!open) return null;

  const setVoiceMode = (voiceMode: VoiceInputMode) => {
    onChange({ ...settings, voiceMode });
  };

  const setProvider = (aiProvider: AIProvider) => {
    let aiModel = '';
    if (aiProvider === 'gemini' || aiProvider === 'openai' || aiProvider === 'claude') {
      const list = status?.models?.[aiProvider] || DEFAULT_MODELS[aiProvider];
      aiModel = list[0] || '';
    }
    onChange({ ...settings, aiProvider, aiModel });
  };

  const activeModelList =
    settings.aiProvider === 'gemini' ||
    settings.aiProvider === 'openai' ||
    settings.aiProvider === 'claude'
      ? status?.models?.[settings.aiProvider] || DEFAULT_MODELS[settings.aiProvider]
      : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 pb-3">
          <h2 className="text-lg font-extrabold text-stone-900">Settings / सेटिंग्स</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 hover:bg-stone-100"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Voice Input Mode */}
        <div className="mt-4">
          <label className="flex items-center gap-2 text-sm font-bold text-stone-800">
            <Mic className="h-4 w-4 text-brand-600" />
            Voice Input Mode
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVoiceMode('wispr')}
              className={`rounded-2xl border-2 p-3 text-left transition ${
                settings.voiceMode === 'wispr'
                  ? 'border-brand-500 bg-brand-50'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <p className="text-sm font-bold text-stone-900">Wispr Flow</p>
              <p className="mt-0.5 text-xs text-stone-600">Focuses box for Flow bubble</p>
            </button>
            <button
              type="button"
              onClick={() => setVoiceMode('browser')}
              className={`rounded-2xl border-2 p-3 text-left transition ${
                settings.voiceMode === 'browser'
                  ? 'border-brand-500 bg-brand-50'
                  : 'border-stone-200 bg-white'
              }`}
            >
              <p className="text-sm font-bold text-stone-900">Browser Mic</p>
              <p className="mt-0.5 text-xs text-stone-600">Web Speech API (hi/or/ta/kn)</p>
            </button>
          </div>
        </div>

        {/* AI Provider & Model Switcher */}
        <div className="mt-5">
          <label className="flex items-center gap-2 text-sm font-bold text-stone-800">
            <Cpu className="h-4 w-4 text-brand-600" />
            AI Provider &amp; Model (/api/ai)
          </label>
          <p className="mt-1 text-xs text-stone-500">
            Keys stay on the server only (.env). Select your preferred live AI model.
          </p>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {(
              [
                { id: 'auto', label: 'Auto (Server Default)' },
                { id: 'claude', label: 'Claude (Anthropic)' },
                { id: 'gemini', label: 'Google Gemini' },
                { id: 'openai', label: 'ChatGPT (OpenAI)' },
              ] as Array<{ id: AIProvider; label: string }>
            ).map((opt) => {
              const keyConfigured =
                opt.id === 'gemini' || opt.id === 'openai' || opt.id === 'claude'
                  ? status?.availableProviders?.[opt.id]
                  : undefined;

              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setProvider(opt.id)}
                  className={`flex flex-col rounded-2xl border-2 p-2.5 text-left transition ${
                    settings.aiProvider === opt.id
                      ? 'border-brand-500 bg-brand-50'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <span className="text-xs font-bold text-stone-900">{opt.label}</span>
                  {keyConfigured !== undefined && (
                    <span
                      className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold ${
                        keyConfigured ? 'text-green-700' : 'text-amber-700'
                      }`}
                    >
                      {keyConfigured ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Key set
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-3 w-3" /> Key not set
                        </>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeModelList.length > 0 && (
            <div className="mt-3">
              <label className="text-xs font-bold text-stone-700">Model</label>
              <select
                value={settings.aiModel || activeModelList[0]}
                onChange={(e) => onChange({ ...settings, aiModel: e.target.value })}
                className="mt-1 w-full rounded-xl border-2 border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-brand-500 focus:outline-none"
              >
                {activeModelList.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Twilio Messaging Status */}
        <div className="mt-4 rounded-2xl border border-stone-200 bg-stone-50 p-3">
          <p className="text-xs font-extrabold text-stone-800">Twilio Messaging (/api/notify)</p>
          <p className="mt-1 text-[11px] font-semibold text-stone-600">
            SMS:{' '}
            <span className={status?.twilio?.smsConfigured ? 'text-green-700' : 'text-amber-700'}>
              {status?.twilio?.smsConfigured ? 'Live (Twilio configured)' : 'Mock mode (add TWILIO_* in .env)'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-2xl bg-stone-900 py-3 text-base font-bold text-white hover:bg-stone-800"
        >
          Done / ठीक है
        </button>
      </div>
    </div>
  );
}
