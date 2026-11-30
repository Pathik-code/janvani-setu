import type { LangCode, SchemeId } from '../types';
import { hi } from './hi';
import { bho } from './bho';
import { mai } from './mai';
import { or } from './or';
import { ta } from './ta';
import { kn } from './kn';

export interface TranslationPack {
  code: LangCode;
  nativeName: string;
  englishName: string;
  speechLocale: string;
  greeting: string;
  appTitle: string;
  newForm: string;
  settings: string;
  back: string;
  next: string;
  confirmYes: string;
  changeBtn: string;
  scanAadhaar: string;
  scanPassbook: string;
  bigKeypad: string;
  tapToSpeak: string;
  listening: string;
  wisprHint: string;
  submitSpoken: string;
  askProblem: string;
  askRoute: string;
  paperForm: string;
  onlineForm: string;
  uploadBlankForm: string;
  useSampleForm: string;
  noiseRetry: string;
  silenceRetry: string;
  sahiHai: string;
  didYouSay: string; // expects {value}
  twoTriesFallback: string;
  readBackTitle: string;
  playAllReadBack: string;
  readBackHint: string;
  checkerVerifyBadge: string;
  otpPrompt: string;
  ekycLabel: string;
  captchaTitle: string;
  captchaSelf: string;
  captchaHelper: string;
  captchaFailed: string;
  callSaathi: string;
  submitPortal: string;
  submittedTitle: string;
  confirmationNo: string;
  playSummary: string;
  sendWhatsAppText: string;
  sendSmsBtn: string;
  sendWhatsAppVoiceBtn: string;
  schemes: Record<
    SchemeId,
    {
      name: string;
      benefit: string;
      papers: string;
    }
  >;
  fields: Record<
    string,
    {
      label: string;
      plainExplain: string;
      question: string;
    }
  >;
}

export const LANGUAGES: Record<LangCode, TranslationPack> = {
  hi,
  bho,
  mai,
  or,
  ta,
  kn,
};

export const LANGUAGE_LIST: TranslationPack[] = [hi, bho, mai, or, ta, kn];

export function getPack(lang: LangCode): TranslationPack {
  return LANGUAGES[lang] ?? hi;
}
