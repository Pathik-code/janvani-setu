import { useEffect } from 'react';
import { FileImage, Globe, Volume2 } from 'lucide-react';
import type { AppSettings, FormRoute, LangCode } from '../types';
import { getPack } from '../i18n';
import { speakText } from '../utils/speech';
import { VoiceButton } from './VoiceButton';

interface Props {
  lang: LangCode;
  settings: AppSettings;
  onSelectRoute: (route: FormRoute) => void;
}

export function Step3Route({ lang, settings, onSelectRoute }: Props) {
  const pack = getPack(lang);

  useEffect(() => {
    speakText({ lang, text: pack.askRoute, audioKey: 'ask_route' });
  }, [lang, pack.askRoute]);

  const handleSpokenRoute = (text: string) => {
    const lower = text.toLowerCase();
    if (/kagaz|paper|कागज़|कागज|कागद|காகித|ಕಾಗದ|କାଗଜ/i.test(lower)) {
      onSelectRoute('paper');
    } else if (/online|ऑनलाइन|ऑनलाईन|ஆன்லைன்|ಆನ್‌ಲೈನ್|ଅନଲାଇନ୍/i.test(lower)) {
      onSelectRoute('online');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between rounded-2xl border border-brand-100 bg-brand-50 p-4">
        <p className="text-lg font-extrabold text-stone-900">{pack.askRoute}</p>
        <button
          type="button"
          onClick={() => speakText({ lang, text: pack.askRoute, audioKey: 'ask_route' })}
          className="rounded-full bg-white p-2.5 text-brand-600 shadow-sm"
          aria-label="Replay question"
        >
          <Volume2 className="h-5 w-5" />
        </button>
      </div>

      {/* Two Large Picture Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onSelectRoute('paper')}
          className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-stone-200 bg-white p-6 shadow-sm transition hover:border-brand-500 active:scale-95"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <FileImage className="h-9 w-9" />
          </div>
          <span className="text-center text-base font-extrabold text-stone-900">
            {pack.paperForm}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectRoute('online')}
          className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-stone-200 bg-white p-6 shadow-sm transition hover:border-brand-500 active:scale-95"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
            <Globe className="h-9 w-9" />
          </div>
          <span className="text-center text-base font-extrabold text-stone-900">
            {pack.onlineForm}
          </span>
        </button>
      </div>

      <VoiceButton lang={lang} voiceMode={settings.voiceMode} onResult={handleSpokenRoute} />
    </div>
  );
}
