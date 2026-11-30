import { useEffect, useState } from 'react';
import { ShieldCheck, PhoneCall, Lock, UserCheck, Users, CheckCircle2 } from 'lucide-react';
import type { ExtractedField, LangCode, SchemeId } from '../types';
import { SCHEME_TEMPLATES } from '../config/schemes';
import { getPack } from '../i18n';
import { speakText } from '../utils/speech';
import { callSaathi, type ToastDispatcher } from '../utils/mocks';

interface Props {
  lang: LangCode;
  schemeId: SchemeId;
  fields: Record<string, ExtractedField>;
  onSubmitted: (confirmationNumber: string) => void;
  notify: ToastDispatcher;
}

const MOCK_CAPTCHA_CODE = '7K4M9';

export function Step6SecurePortal({ lang, schemeId, fields, onSubmitted, notify }: Props) {
  const pack = getPack(lang);
  const template = SCHEME_TEMPLATES[schemeId];

  const [otp, setOtp] = useState('');
  const [ekycChecked, setEkycChecked] = useState(false);
  const [captchaMode, setCaptchaMode] = useState<'self' | 'helper' | null>(null);
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaFailed, setCaptchaFailed] = useState(false);

  useEffect(() => {
    speakText({ lang, text: pack.otpPrompt, audioKey: 'otp_prompt' });
  }, [lang, pack.otpPrompt]);

  const handleSubmitPortal = () => {
    if (otp.trim().length < 4) {
      notify({ title: pack.otpPrompt, description: 'Enter the 4–6 digit OTP manually.', variant: 'warning' });
      return;
    }
    if (!ekycChecked) {
      notify({ title: 'e-KYC Required', description: pack.ekycLabel, variant: 'warning' });
      return;
    }
    if (captchaInput.trim().toUpperCase() !== MOCK_CAPTCHA_CODE) {
      setCaptchaFailed(true);
      speakText({ lang, text: pack.captchaFailed });
      return;
    }

    const confNo = `JV-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;
    onSubmitted(confNo);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Mock Government Portal Banner */}
      <div className="rounded-3xl border-2 border-blue-200 bg-blue-50 p-4">
        <div className="flex items-center gap-2 text-blue-900">
          <ShieldCheck className="h-5 w-5" />
          <h2 className="text-sm font-extrabold">{template.portalName}</h2>
        </div>
        <p className="mt-0.5 truncate text-[11px] font-mono text-blue-700">
          {template.portalUrlMock}
        </p>

        {/* Auto-filled Preview Grid */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {template.fields.map((def) => (
            <div key={def.key} className="rounded-xl bg-white p-2 shadow-sm">
              <p className="text-[10px] font-bold uppercase text-stone-400">
                {pack.fields[def.key]?.label || def.key}
              </p>
              <p className="truncate text-xs font-extrabold text-stone-900">
                {fields[def.key]?.value || '—'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Secure Step 1: Manual OTP & e-KYC */}
      <div className="rounded-3xl border-2 border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2 text-brand-700">
          <Lock className="h-5 w-5" />
          <p className="text-base font-extrabold">{pack.otpPrompt}</p>
        </div>

        <input
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
          placeholder="OTP (e.g. 123456)"
          className="mt-3 w-full rounded-2xl border-2 border-stone-300 bg-stone-50 px-4 py-3 text-center text-2xl font-extrabold tracking-[0.4em] text-stone-900 focus:border-brand-500 focus:outline-none"
        />

        <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-2xl bg-stone-50 p-3">
          <input
            type="checkbox"
            checked={ekycChecked}
            onChange={(e) => setEkycChecked(e.target.checked)}
            className="h-6 w-6 accent-trust-600"
          />
          <span className="text-sm font-bold text-stone-800">{pack.ekycLabel}</span>
        </label>
      </div>

      {/* Secure Step 2: CAPTCHA */}
      <div className="rounded-3xl border-2 border-stone-200 bg-white p-4 shadow-sm">
        <p className="text-base font-extrabold text-stone-900">{pack.captchaTitle}</p>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCaptchaMode('self')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border-2 py-3 text-xs font-extrabold ${
              captchaMode === 'self'
                ? 'border-brand-500 bg-brand-50 text-brand-700'
                : 'border-stone-200 bg-stone-50 text-stone-700'
            }`}
          >
            <UserCheck className="h-4 w-4" />
            {pack.captchaSelf}
          </button>
          <button
            type="button"
            onClick={() => setCaptchaMode('helper')}
            className={`flex items-center justify-center gap-1.5 rounded-2xl border-2 py-3 text-xs font-extrabold ${
              captchaMode === 'helper'
                ? 'border-brand-500 bg-brand-50 text-brand-700'
                : 'border-stone-200 bg-stone-50 text-stone-700'
            }`}
          >
            <Users className="h-4 w-4" />
            {pack.captchaHelper}
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <div className="select-none rounded-xl border-2 border-dashed border-stone-400 bg-stone-100 px-4 py-2.5 font-mono text-xl font-black tracking-[0.3em] text-stone-800 line-through">
            {MOCK_CAPTCHA_CODE}
          </div>
          <input
            type="text"
            value={captchaInput}
            onChange={(e) => {
              setCaptchaInput(e.target.value);
              setCaptchaFailed(false);
            }}
            placeholder="7K4M9"
            className="min-w-0 flex-1 rounded-xl border-2 border-stone-300 px-3 py-2.5 text-center font-mono text-lg font-extrabold uppercase focus:border-brand-500 focus:outline-none"
          />
        </div>

        {captchaFailed && (
          <div className="mt-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-3">
            <p className="text-xs font-extrabold text-amber-950">{pack.captchaFailed}</p>
            <button
              type="button"
              onClick={() => callSaathi('CAPTCHA verification help', notify)}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 py-3 text-sm font-extrabold text-white shadow hover:bg-amber-700"
            >
              <PhoneCall className="h-4 w-4" />
              {pack.callSaathi}
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleSubmitPortal}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-trust-600 py-4 text-lg font-extrabold text-white shadow-lg hover:bg-trust-700"
      >
        <CheckCircle2 className="h-6 w-6" />
        {pack.submitPortal}
      </button>
    </div>
  );
}
