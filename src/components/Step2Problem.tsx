import { useEffect, useState } from 'react';
import { Check, Volume2, FileText, RefreshCw, MessageCircle } from 'lucide-react';
import type { AppSettings, ExtractedField, LangCode, SchemeId } from '../types';
import { getPack } from '../i18n';
import { speakText } from '../utils/speech';
import { isAffirmative } from '../utils/validation';
import { callAI } from '../services/aiClient';
import { VoiceButton } from './VoiceButton';
import type { ToastDispatcher } from '../utils/mocks';

interface Props {
  lang: LangCode;
  settings: AppSettings;
  onChangeLang: (lang: LangCode) => void;
  onConfirmScheme: (
    schemeId: SchemeId,
    problemText: string,
    extractedFields: Record<string, ExtractedField>
  ) => void;
  notify: ToastDispatcher;
}

export function Step2Problem({
  lang,
  settings,
  onConfirmScheme,
  notify,
}: Props) {
  const pack = getPack(lang);
  const [loading, setLoading] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [matchedScheme, setMatchedScheme] = useState<SchemeId | null>(null);
  const [extracted, setExtracted] = useState<Record<string, ExtractedField>>({});
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [activeModelLabel, setActiveModelLabel] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showQuickButtons, setShowQuickButtons] = useState(false);

  useEffect(() => {
    speakText({ lang, text: pack.askProblem, audioKey: 'ask_problem' });
  }, [lang, pack.askProblem]);

  const processUtterance = async (text: string) => {
    if (matchedScheme && isAffirmative(text)) {
      onConfirmScheme(matchedScheme, heardText, extracted);
      return;
    }

    setErrorMsg(null);
    setHeardText(text);
    setLoading(true);

    try {
      const res = await callAI({
        action: 'match_scheme',
        lang,
        text,
        provider: settings.aiProvider,
        model: settings.aiModel,
      });

      if (!res.ok) {
        setErrorMsg(res.message || 'AI request failed. Check your API key and credits in .env.');
        notify({ title: 'AI Error', description: res.message, variant: 'warning' });
        return;
      }

      setActiveModelLabel(`${res.providerUsed.toUpperCase()} (${res.modelUsed})`);

      // User asked a question or explained why they are stuck instead of stating a scheme problem
      if (!res.schemeId || res.needsClarification) {
        const guidance = res.reply || pack.askProblem;
        setAiReply(guidance);
        speakText({ lang, text: guidance });
        return;
      }

      setMatchedScheme(res.schemeId);
      setExtracted(res.fields ?? {});
      setAiReply(res.reply ?? null);

      const schemeInfo = pack.schemes[res.schemeId];
      const spokenCard = res.reply
        ? `${res.reply} ${schemeInfo.name}. ${schemeInfo.benefit} ${activePackConfirm(pack)}`
        : `${schemeInfo.name}. ${schemeInfo.benefit} ${schemeInfo.papers} ${pack.sahiHai}`;
      speakText({ lang, text: spokenCard });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not reach /api/ai';
      setErrorMsg(msg);
      notify({ title: 'Network Error', description: msg, variant: 'warning' });
    } finally {
      setLoading(false);
    }
  };

  const schemeInfo = matchedScheme ? pack.schemes[matchedScheme] : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Spoken Prompt Header */}
      <div className="flex items-center justify-between rounded-2xl border border-brand-100 bg-brand-50 p-4">
        <p className="text-lg font-extrabold text-stone-900">{pack.askProblem}</p>
        <button
          type="button"
          onClick={() => speakText({ lang, text: pack.askProblem, audioKey: 'ask_problem' })}
          className="rounded-full bg-white p-2.5 text-brand-600 shadow-sm"
          aria-label="Replay prompt"
        >
          <Volume2 className="h-5 w-5" />
        </button>
      </div>

      {/* Conversational AI Reply Bubble (when user asks a question or is stuck) */}
      {aiReply && !matchedScheme && (
        <div className="flex items-start gap-3 rounded-2xl border-2 border-brand-200 bg-white p-4 shadow-sm">
          <div className="rounded-xl bg-brand-100 p-2 text-brand-700">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            {activeModelLabel && (
              <p className="text-[10px] font-extrabold uppercase text-brand-600">
                {activeModelLabel}
              </p>
            )}
            <p className="mt-0.5 text-sm font-bold text-stone-900">{aiReply}</p>
          </div>
          <button
            type="button"
            onClick={() => speakText({ lang, text: aiReply })}
            className="rounded-full p-2 text-brand-600 hover:bg-brand-50"
            aria-label="Read reply"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Scheme Match Card */}
      {matchedScheme && schemeInfo && (
        <div className="rounded-3xl border-2 border-trust-600 bg-trust-50 p-4 shadow-md">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-trust-600 p-2.5 text-white">
              <FileText className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h3 className="text-lg font-extrabold text-stone-900">{schemeInfo.name}</h3>
                {activeModelLabel && (
                  <span className="rounded-full border border-brand-200 bg-white px-2 py-0.5 text-[10px] font-extrabold text-brand-700">
                    {activeModelLabel}
                  </span>
                )}
              </div>
              {aiReply && (
                <p className="mt-1 rounded-xl bg-white/90 px-3 py-2 text-xs font-bold text-brand-700">
                  {aiReply}
                </p>
              )}
              <p className="mt-1 text-sm font-medium text-stone-800">{schemeInfo.benefit}</p>
              <p className="mt-2 rounded-xl bg-white/80 px-3 py-2 text-xs font-bold text-stone-700">
                📄 {schemeInfo.papers}
              </p>
            </div>
          </div>

          {Object.keys(extracted).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {Object.entries(extracted).map(([k, f]) => (
                <span
                  key={k}
                  className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-stone-800 shadow-sm"
                >
                  {pack.fields[k]?.label || k}: {f.value}
                </span>
              ))}
            </div>
          )}

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => onConfirmScheme(matchedScheme, heardText, extracted)}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-trust-600 py-3.5 text-base font-extrabold text-white shadow hover:bg-trust-700"
            >
              <Check className="h-6 w-6" />
              {pack.confirmYes}
            </button>
            <button
              type="button"
              onClick={() => {
                setMatchedScheme(null);
                setExtracted({});
                setAiReply(null);
              }}
              className="rounded-2xl border-2 border-stone-300 bg-white px-4 py-3.5 text-stone-700"
              aria-label="Retry"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-3 text-center text-xs font-bold text-red-900">
          {errorMsg}
        </div>
      )}

      {/* ONE BIG VOICE BUTTON */}
      <VoiceButton
        lang={lang}
        voiceMode={settings.voiceMode}
        disabled={loading}
        onResult={(t) => void processUtterance(t)}
        onSilenceFallback={() => setShowQuickButtons(true)}
      />

      {/* Shown after 8s silence fallback */}
      {showQuickButtons && (
        <div className="grid grid-cols-3 gap-2">
          {(['crop_insurance', 'pm_kisan', 'mgnrega'] as SchemeId[]).map((sid) => (
            <button
              key={sid}
              type="button"
              onClick={() => onConfirmScheme(sid, pack.schemes[sid].name, {})}
              className="rounded-2xl border border-brand-200 bg-brand-50 p-3 text-center text-xs font-extrabold text-brand-700"
            >
              {pack.schemes[sid].name.split(' ')[0]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function activePackConfirm(pack: ReturnType<typeof getPack>): string {
  return pack.sahiHai;
}
