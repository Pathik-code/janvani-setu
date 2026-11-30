import { Volume2 } from 'lucide-react';
import { LANGUAGE_LIST } from '../i18n';
import type { LangCode } from '../types';
import { speakText } from '../utils/speech';

interface Props {
  selectedLang: LangCode;
  onSelect: (lang: LangCode) => void;
}

export function Step1Language({ selectedLang, onSelect }: Props) {
  const handlePick = (lang: LangCode, greeting: string) => {
    speakText({ lang, text: greeting, audioKey: 'greeting' });
    onSelect(lang);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="text-center">
        <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-600">
          <Volume2 className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-extrabold text-stone-900">अपनी भाषा चुनें</h2>
        <p className="mt-1 text-sm font-medium text-stone-600">Choose your language</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {LANGUAGE_LIST.map((pack) => {
          const active = pack.code === selectedLang;
          return (
            <button
              key={pack.code}
              type="button"
              onClick={() => handlePick(pack.code, pack.greeting)}
              className={`flex flex-col items-center justify-center rounded-3xl border-2 p-5 shadow-sm transition active:scale-95 ${
                active
                  ? 'border-brand-500 bg-brand-50'
                  : 'border-stone-200 bg-white hover:border-brand-500'
              }`}
            >
              <span className="text-2xl font-extrabold text-stone-900">{pack.nativeName}</span>
              <span className="mt-1 text-xs font-semibold text-stone-500">{pack.englishName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
