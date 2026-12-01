import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Keyboard, MessageCircle, ScanLine, Volume2 } from 'lucide-react';
import type {
  AppSettings,
  ExtractedField,
  FormFieldDef,
  LangCode,
  SchemeId,
} from '../types';
import { SCHEME_TEMPLATES } from '../config/schemes';
import { convertLandArea } from '../config/landUnits';
import { getPack } from '../i18n';
import { callAI } from '../services/aiClient';
import { speakText } from '../utils/speech';
import {
  formatNumberForSpeech,
  isAffirmative,
  isNegative,
  validateFieldValue,
} from '../utils/validation';
import { VoiceButton } from './VoiceButton';
import { BigKeypadModal } from './BigKeypadModal';
import { CameraScanModal } from './CameraScanModal';
import type { ToastDispatcher } from '../utils/mocks';

interface Props {
  lang: LangCode;
  schemeId: SchemeId;
  settings: AppSettings;
  fields: Record<string, ExtractedField>;
  onUpdateFields: (next: Record<string, ExtractedField>) => void;
  onComplete: () => void;
  notify: ToastDispatcher;
}

export function Step4OnlineForm({
  lang,
  schemeId,
  settings,
  fields,
  onUpdateFields,
  onComplete,
  notify,
}: Props) {
  const pack = getPack(lang);
  const template = SCHEME_TEMPLATES[schemeId];

  const [busy, setBusy] = useState(false);
  const [pendingField, setPendingField] = useState<ExtractedField | null>(null);
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [failCount, setFailCount] = useState(0);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [cameraDocType, setCameraDocType] = useState<'aadhaar' | 'passbook' | null>(null);

  const missingFields = useMemo(() => {
    const missing = template.fields.filter((f) => !fields[f.key]?.value);
    if (fields.landArea?.value && missing.some((f) => f.key === 'district')) {
      return [
        ...missing.filter((f) => f.key === 'district'),
        ...missing.filter((f) => f.key !== 'district'),
      ];
    }
    return missing;
  }, [template.fields, fields]);

  const currentField: FormFieldDef | undefined = missingFields[0];

  useEffect(() => {
    if (!currentField) return;
    setAiReply(null);
    const meta = pack.fields[currentField.key];
    if (meta) {
      speakText({ lang, text: meta.question });
    }
  }, [currentField?.key, lang, pack.fields]);

  const recalcLandIfDistrict = (updated: Record<string, ExtractedField>) => {
    if (updated.district?.value && updated.landArea?.landMeta) {
      const lm = updated.landArea.landMeta;
      const conv = convertLandArea(lm.localValue, lm.unit, updated.district.value);
      updated.landArea = {
        ...updated.landArea,
        checkerVerify: conv.checkerVerify,
        landMeta: {
          localValue: conv.localValue,
          unit: conv.unit,
          hectares: conv.hectares,
          districtKnown: conv.districtKnown,
          districtUsed: conv.districtUsed,
        },
      };
    }
    return updated;
  };

  const commitValue = (def: FormFieldDef, extracted: ExtractedField) => {
    const updated = recalcLandIfDistrict({
      ...fields,
      [def.key]: { ...extracted, confirmed: true },
    });
    onUpdateFields(updated);
    setPendingField(null);
    setAiReply(null);
    setFailCount(0);
  };

  const handleVoiceAnswer = async (text: string) => {
    if (!currentField) return;

    if (pendingField) {
      if (isAffirmative(text)) {
        commitValue(currentField, pendingField);
        return;
      }
      if (isNegative(text)) {
        setPendingField(null);
        setFailCount((c) => c + 1);
        return;
      }
    }

    setBusy(true);
    try {
      const existing: Record<string, string> = {};
      for (const [k, v] of Object.entries(fields)) existing[k] = v.value;

      const meta = pack.fields[currentField.key];
      const res = await callAI({
        action: 'extract_field',
        lang,
        text,
        schemeId,
        targetField: currentField.key,
        targetQuestion: meta?.question || currentField.key,
        existingFields: existing,
        provider: settings.aiProvider,
        model: settings.aiModel,
      });

      if (!res.ok) {
        notify({ title: 'AI Error', description: res.message, variant: 'warning' });
        return;
      }

      // Save any extra fields the user happened to mention besides targetField
      const extraFields: Record<string, ExtractedField> = {};
      if (res.fields) {
        for (const [k, v] of Object.entries(res.fields)) {
          if (k !== currentField.key && v?.value) {
            extraFields[k] = { ...v, confirmed: true };
          }
        }
      }
      if (Object.keys(extraFields).length > 0) {
        onUpdateFields(recalcLandIfDistrict({ ...fields, ...extraFields }));
      }

      const found = res.fields?.[currentField.key];

      // If user explained why they are stuck or asked a question instead of answering:
      if (!found) {
        if (res.reply) {
          setAiReply(res.reply);
          speakText({ lang, text: res.reply });
        } else {
          const nextFails = failCount + 1;
          setFailCount(nextFails);
          speakText({
            lang,
            text: nextFails >= 2 ? pack.twoTriesFallback : pack.noiseRetry,
            audioKey: nextFails < 2 ? 'noise_retry' : undefined,
          });
        }
        return;
      }

      const check = validateFieldValue(currentField.validationType, found.value);
      if (!check.valid) {
        const nextFails = failCount + 1;
        setFailCount(nextFails);
        notify({ title: 'Validation', description: check.errorKey, variant: 'warning' });
        speakText({
          lang,
          text: nextFails >= 2 ? pack.twoTriesFallback : check.errorKey || pack.noiseRetry,
        });
        return;
      }

      const clean: ExtractedField = { ...found, value: check.normalized };
      setPendingField(clean);
      setAiReply(res.reply ?? null);

      const spokenVal =
        currentField.validationType === 'mobile' ||
        currentField.validationType === 'aadhaar' ||
        currentField.validationType === 'ifsc' ||
        currentField.validationType === 'number'
          ? formatNumberForSpeech(clean.value)
          : clean.value;

      const confirmSpeech =
        clean.confidence === 'low'
          ? pack.didYouSay.replace('{value}', spokenVal)
          : `${spokenVal}. ${pack.sahiHai}`;
      speakText({ lang, text: confirmSpeech });
    } catch (err) {
      notify({
        title: 'Network Error',
        description: err instanceof Error ? err.message : 'Failed to reach /api/ai',
        variant: 'warning',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCapturedDocument = async (docType: 'aadhaar' | 'passbook', imageBase64: string) => {
    setCameraDocType(null);
    setBusy(true);
    try {
      const res = await callAI({
        action: 'scan_document',
        lang,
        documentType: docType,
        imageBase64,
        provider: settings.aiProvider,
        model: settings.aiModel,
      });

      if (!res.ok) {
        notify({ title: 'Document Scan Error', description: res.message, variant: 'warning' });
        return;
      }

      if (res.fields && Object.keys(res.fields).length > 0) {
        const incoming: Record<string, ExtractedField> = { ...fields };
        for (const [k, v] of Object.entries(res.fields)) {
          if (!incoming[k]?.value || v.confidence !== 'low') {
            incoming[k] = v;
          }
        }
        const merged = recalcLandIfDistrict(incoming);
        onUpdateFields(merged);
        notify({
          title: `${docType === 'aadhaar' ? 'Aadhaar' : 'Passbook'} Scanned`,
          description: `Extracted ${Object.keys(res.fields).length} field(s) via AI Vision.`,
          variant: 'success',
        });
      }
      if (res.reply) {
        setAiReply(res.reply);
        speakText({ lang, text: res.reply });
      }
    } catch (err) {
      notify({
        title: 'Scan Error',
        description: err instanceof Error ? err.message : 'Could not scan photo',
        variant: 'warning',
      });
    } finally {
      setBusy(false);
    }
  };

  const filledCount = template.fields.length - missingFields.length;

  if (!currentField) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-trust-600 text-white">
          <Check className="h-9 w-9" />
        </div>
        <h3 className="text-xl font-extrabold text-stone-900">All fields filled!</h3>
        <button
          type="button"
          onClick={onComplete}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-trust-600 py-4 text-lg font-extrabold text-white shadow"
        >
          {pack.readBackTitle}
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    );
  }

  const fieldMeta = pack.fields[currentField.key];

  return (
    <div className="flex flex-col gap-4">
      {/* Progress Bar */}
      <div className="flex items-center justify-between text-xs font-bold text-stone-500">
        <span>{pack.schemes[schemeId].name}</span>
        <span>
          {filledCount} / {template.fields.length}
        </span>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
        <div
          className="h-full bg-brand-500 transition-all"
          style={{ width: `${Math.round((filledCount / template.fields.length) * 100)}%` }}
        />
      </div>

      {/* Already Filled Chips */}
      {filledCount > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {template.fields
            .filter((f) => fields[f.key]?.value)
            .map((f) => (
              <span
                key={f.key}
                className="rounded-full border border-green-200 bg-trust-50 px-2.5 py-1 text-xs font-bold text-trust-700"
              >
                ✓ {pack.fields[f.key]?.label || f.key}: {fields[f.key].value}
              </span>
            ))}
        </div>
      )}

      {/* Current Question Card */}
      <div className="flex items-start justify-between gap-2 rounded-3xl border-2 border-brand-200 bg-brand-50 p-4">
        <div>
          <p className="text-lg font-extrabold text-stone-900">
            {fieldMeta?.question || currentField.key}
          </p>
          {fieldMeta?.plainExplain && (
            <p className="mt-1 text-xs font-semibold text-stone-600">{fieldMeta.plainExplain}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => speakText({ lang, text: fieldMeta?.question || currentField.key })}
          className="shrink-0 rounded-full bg-white p-2.5 text-brand-600 shadow-sm"
          aria-label="Replay question"
        >
          <Volume2 className="h-5 w-5" />
        </button>
      </div>

      {/* Conversational AI Guidance Bubble (answers stuck user questions!) */}
      {aiReply && !pendingField && (
        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-blue-200 bg-blue-50 p-3.5">
          <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <p className="flex-1 text-sm font-bold text-blue-950">{aiReply}</p>
          <button
            type="button"
            onClick={() => speakText({ lang, text: aiReply })}
            className="rounded-full p-1.5 text-blue-700 hover:bg-blue-100"
            aria-label="Read AI reply"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Repeat & "Sahi hai?" Confirmation */}
      {pendingField && (
        <div className="rounded-2xl border-2 border-trust-600 bg-trust-50 p-3.5">
          <p className="text-base font-extrabold text-stone-900">
            {pendingField.confidence === 'low'
              ? pack.didYouSay.replace('{value}', pendingField.value)
              : `${pendingField.value} — ${pack.sahiHai}`}
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => commitValue(currentField, pendingField)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-trust-600 py-3 text-sm font-extrabold text-white"
            >
              <Check className="h-5 w-5" />
              {pack.confirmYes}
            </button>
            <button
              type="button"
              onClick={() => setPendingField(null)}
              className="rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-bold text-stone-700"
            >
              {pack.changeBtn}
            </button>
          </div>
        </div>
      )}

      {/* Two Failed Tries Fallback Notice */}
      {failCount >= 2 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900">
          {pack.twoTriesFallback}
        </div>
      )}

      {/* Real Camera Scan (Aadhaar / Passbook) & Big Keypad */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => setCameraDocType('aadhaar')}
          className="flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800 hover:border-brand-500"
        >
          <ScanLine className="h-4 w-4 text-brand-600" />
          {pack.scanAadhaar}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setCameraDocType('passbook')}
          className="flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800 hover:border-brand-500"
        >
          <ScanLine className="h-4 w-4 text-brand-600" />
          {pack.scanPassbook}
        </button>
        <button
          type="button"
          onClick={() => setKeypadOpen(true)}
          className="flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800 hover:border-brand-500"
        >
          <Keyboard className="h-4 w-4 text-brand-600" />
          {pack.bigKeypad}
        </button>
      </div>

      {/* ONE BIG VOICE BUTTON */}
      <VoiceButton
        lang={lang}
        voiceMode={settings.voiceMode}
        disabled={busy}
        onResult={(t) => void handleVoiceAnswer(t)}
      />

      {/* Jump to Read-Back */}
      <button
        type="button"
        onClick={onComplete}
        className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-stone-300 bg-white py-3 text-xs font-bold text-stone-700 hover:bg-stone-50"
      >
        {pack.readBackTitle} <ArrowRight className="h-4 w-4" />
      </button>

      {/* Scanning Banner */}
      {busy && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-center text-xs font-extrabold text-blue-900">
          AI Vision / Claude is processing...
        </div>
      )}

      {/* Real Camera Scanner Modal */}
      <CameraScanModal
        open={cameraDocType !== null}
        title={cameraDocType === 'passbook' ? pack.scanPassbook : pack.scanAadhaar}
        subtitle="Hold document steady inside the frame or load a sample photo"
        sampleUrl={
          cameraDocType === 'passbook'
            ? '/samples/sample-bank-passbook.png'
            : '/samples/sample-aadhaar-card.png'
        }
        sampleLabel={cameraDocType === 'passbook' ? 'Sample Passbook' : 'Sample Aadhaar'}
        onClose={() => setCameraDocType(null)}
        onCapture={(dataUrl) => {
          if (cameraDocType) {
            void handleCapturedDocument(cameraDocType, dataUrl);
          }
        }}
      />

      <BigKeypadModal
        open={keypadOpen}
        label={fieldMeta?.label || currentField.key}
        validationType={currentField.validationType}
        onClose={() => setKeypadOpen(false)}
        onSubmit={(val) => {
          setKeypadOpen(false);
          const check = validateFieldValue(currentField.validationType, val);
          if (!check.valid) {
            notify({ title: 'Invalid value', description: check.errorKey, variant: 'warning' });
            return;
          }
          commitValue(currentField, {
            value: check.normalized,
            wordsHeard: 'Keypad',
            confidence: 'high',
          });
        }}
      />
    </div>
  );
}
