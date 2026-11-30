import { useEffect } from 'react';
import { CheckCircle2, MessageCircle, MessageSquare, Mic, RotateCcw, Volume2 } from 'lucide-react';
import type { ExtractedField, LangCode, SchemeId } from '../types';
import { getPack } from '../i18n';
import { speakText } from '../utils/speech';
import {
  buildWhatsAppTextLink,
  sendSms,
  sendWhatsAppVoice,
  type ToastDispatcher,
} from '../utils/mocks';

interface Props {
  lang: LangCode;
  schemeId: SchemeId;
  fields: Record<string, ExtractedField>;
  confirmationNumber: string;
  onNewForm: () => void;
  notify: ToastDispatcher;
}

export function Step7Submit({
  lang,
  schemeId,
  fields,
  confirmationNumber,
  onNewForm,
  notify,
}: Props) {
  const pack = getPack(lang);
  const scheme = pack.schemes[schemeId];
  const phone = fields.mobile?.value || '';

  const summaryText = [
    `${pack.appTitle} — ${scheme.name}`,
    `${pack.confirmationNo}: ${confirmationNumber}`,
    fields.name?.value ? `${pack.fields.name.label}: ${fields.name.value}` : '',
    fields.village?.value ? `${pack.fields.village.label}: ${fields.village.value}` : '',
    fields.district?.value ? `${pack.fields.district.label}: ${fields.district.value}` : '',
    fields.landArea?.value ? `${pack.fields.landArea.label}: ${fields.landArea.value}` : '',
    fields.aadhaar?.value ? `${pack.fields.aadhaar.label}: ${fields.aadhaar.value}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const spokenSummary = `${pack.submittedTitle} ${scheme.name}. ${pack.confirmationNo}: ${confirmationNumber.split('').join(' ')}.`;

  useEffect(() => {
    speakText({ lang, text: spokenSummary });
  }, [lang, spokenSummary]);

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-trust-600 text-white shadow-lg">
        <CheckCircle2 className="h-12 w-12" />
      </div>

      <div>
        <h2 className="text-2xl font-extrabold text-stone-900">{pack.submittedTitle}</h2>
        <p className="mt-1 text-sm font-bold text-stone-600">{scheme.name}</p>
      </div>

      <div className="w-full rounded-3xl border-2 border-trust-600 bg-trust-50 p-4">
        <p className="text-xs font-bold uppercase text-trust-700">{pack.confirmationNo}</p>
        <p className="mt-1 font-mono text-2xl font-black tracking-wider text-stone-900">
          {confirmationNumber}
        </p>
      </div>

      <button
        type="button"
        onClick={() => speakText({ lang, text: spokenSummary })}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-500 py-3.5 text-base font-extrabold text-white shadow hover:bg-brand-600"
      >
        <Volume2 className="h-5 w-5" />
        {pack.playSummary}
      </button>

      {/* Share / Dispatch Buttons */}
      <div className="grid w-full grid-cols-1 gap-2.5">
        <a
          href={buildWhatsAppTextLink(summaryText, phone)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-2xl bg-green-600 py-3.5 text-sm font-extrabold text-white shadow hover:bg-green-700"
        >
          <MessageCircle className="h-5 w-5" />
          {pack.sendWhatsAppText} (wa.me)
        </a>

        <button
          type="button"
          onClick={() => sendSms(phone, confirmationNumber, notify)}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-stone-300 bg-white py-3.5 text-sm font-extrabold text-stone-900 hover:bg-stone-50"
        >
          <MessageSquare className="h-5 w-5 text-blue-600" />
          {pack.sendSmsBtn}
        </button>

        <button
          type="button"
          onClick={() => sendWhatsAppVoice(phone, confirmationNumber, notify)}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-green-600 bg-green-50 py-3.5 text-sm font-extrabold text-green-900 hover:bg-green-100"
        >
          <Mic className="h-5 w-5 text-green-700" />
          {pack.sendWhatsAppVoiceBtn}
        </button>
      </div>

      {/* Wipe Session / Naya Form */}
      <button
        type="button"
        onClick={onNewForm}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 py-4 text-base font-extrabold text-white hover:bg-stone-800"
      >
        <RotateCcw className="h-5 w-5" />
        {pack.newForm}
      </button>
    </div>
  );
}
