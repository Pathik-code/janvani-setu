import { useEffect, useState } from 'react';
import { Camera, Check, Keyboard, MessageCircle, ScanLine, ArrowRight, Volume2 } from 'lucide-react';
import type {
  AppSettings,
  ExtractedField,
  LangCode,
  PaperFieldBox,
} from '../types';
import { getPack } from '../i18n';
import { callAI } from '../services/aiClient';
import { speakText } from '../utils/speech';
import { isAffirmative, isNegative, validateFieldValue } from '../utils/validation';
import { convertLandArea } from '../config/landUnits';
import { VoiceButton } from './VoiceButton';
import { BigKeypadModal } from './BigKeypadModal';
import { CameraScanModal } from './CameraScanModal';
import type { ToastDispatcher } from '../utils/mocks';

interface Props {
  lang: LangCode;
  settings: AppSettings;
  fields: Record<string, ExtractedField>;
  paperImageDataUrl: string | null;
  paperFields: PaperFieldBox[];
  onUpdatePaper: (imageUrl: string, boxes: PaperFieldBox[]) => void;
  onUpdateFields: (next: Record<string, ExtractedField>) => void;
  onComplete: () => void;
  notify: ToastDispatcher;
}

export function Step4PaperForm({
  lang,
  settings,
  fields,
  paperImageDataUrl,
  paperFields,
  onUpdatePaper,
  onUpdateFields,
  onComplete,
  notify,
}: Props) {
  const pack = getPack(lang);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [pendingField, setPendingField] = useState<ExtractedField | null>(null);
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [failCount, setFailCount] = useState(0);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'form' | 'aadhaar' | 'passbook' | null>(null);

  const currentBox = paperFields[activeIndex];

  useEffect(() => {
    if (!currentBox) return;
    setAiReply(null);
    const fieldMeta = pack.fields[currentBox.key];
    const prompt = `${currentBox.order}. ${fieldMeta?.question || currentBox.label}`;
    speakText({ lang, text: prompt });
  }, [activeIndex, currentBox, lang, pack.fields]);

  const analyzeImage = async (dataUrl: string) => {
    setCameraMode(null);
    setAnalyzing(true);
    try {
      const res = await callAI({
        action: 'analyze_paper_form',
        lang,
        imageBase64: dataUrl,
        provider: settings.aiProvider,
        model: settings.aiModel,
      });
      if (!res.ok) {
        notify({ title: 'Form Scan Error', description: res.message, variant: 'warning' });
        return;
      }
      if (!res.paperFields || res.paperFields.length === 0) {
        notify({
          title: 'No Empty Fields Detected',
          description: 'Please retake a clearer photo of the blank form.',
          variant: 'warning',
        });
        return;
      }
      onUpdatePaper(dataUrl, res.paperFields);
      setActiveIndex(0);
    } catch (err) {
      notify({
        title: 'Form Scan Error',
        description: err instanceof Error ? err.message : 'Failed to analyze form',
        variant: 'warning',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDocScan = async (docType: 'aadhaar' | 'passbook', imageBase64: string) => {
    setCameraMode(null);
    setAnalyzing(true);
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
        notify({ title: 'Scan Error', description: res.message, variant: 'warning' });
        return;
      }
      if (res.fields && Object.keys(res.fields).length > 0) {
        const merged: Record<string, ExtractedField> = { ...fields };
        for (const [k, v] of Object.entries(res.fields)) {
          if (!merged[k]?.value || v.confidence !== 'low') {
            merged[k] = v;
          }
        }
        if (merged.district?.value && merged.landArea?.landMeta) {
          const lm = merged.landArea.landMeta;
          const conv = convertLandArea(lm.localValue, lm.unit, merged.district.value);
          merged.landArea = {
            ...merged.landArea,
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
    } finally {
      setAnalyzing(false);
    }
  };

  const commitField = (box: PaperFieldBox, extracted: ExtractedField) => {
    const updated: Record<string, ExtractedField> = {
      ...fields,
      [box.key]: { ...extracted, confirmed: true },
    };

    if (box.key === 'district' && updated.landArea?.landMeta) {
      const lm = updated.landArea.landMeta;
      const conv = convertLandArea(lm.localValue, lm.unit, extracted.value);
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

    onUpdateFields(updated);
    setPendingField(null);
    setAiReply(null);
    setFailCount(0);

    if (activeIndex + 1 < paperFields.length) {
      setActiveIndex(activeIndex + 1);
    } else {
      onComplete();
    }
  };

  const handleVoiceAnswer = async (text: string) => {
    if (!currentBox) return;

    if (pendingField) {
      if (isAffirmative(text)) {
        commitField(currentBox, pendingField);
        return;
      }
      if (isNegative(text)) {
        setPendingField(null);
        setFailCount((c) => c + 1);
        return;
      }
    }

    setAnalyzing(true);
    try {
      const existing: Record<string, string> = {};
      for (const [k, v] of Object.entries(fields)) existing[k] = v.value;

      const fieldMeta = pack.fields[currentBox.key];
      const res = await callAI({
        action: 'extract_field',
        lang,
        text,
        targetField: currentBox.key,
        targetQuestion: fieldMeta?.question || currentBox.label,
        existingFields: existing,
        provider: settings.aiProvider,
        model: settings.aiModel,
      });

      if (!res.ok) {
        notify({ title: 'AI Error', description: res.message, variant: 'warning' });
        return;
      }

      const found = res.fields?.[currentBox.key];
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

      const vType = currentBox.validationType || 'text';
      const check = validateFieldValue(vType, found.value);
      if (!check.valid) {
        const nextFails = failCount + 1;
        setFailCount(nextFails);
        notify({ title: 'Check Value', description: check.errorKey, variant: 'warning' });
        return;
      }

      const clean: ExtractedField = { ...found, value: check.normalized };
      setPendingField(clean);
      const confirmMsg =
        clean.confidence === 'low'
          ? pack.didYouSay.replace('{value}', clean.value)
          : `${clean.value}. ${pack.sahiHai}`;
      speakText({ lang, text: confirmMsg });
    } finally {
      setAnalyzing(false);
    }
  };

  // Phase 1: Open Real Camera to photograph blank paper form
  if (!paperImageDataUrl || paperFields.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-2xl border border-brand-100 bg-brand-50 p-4 text-center">
          <h3 className="text-lg font-extrabold text-stone-900">{pack.paperForm}</h3>
          <p className="mt-1 text-sm text-stone-700">{pack.uploadBlankForm}</p>
        </div>

        <button
          type="button"
          disabled={analyzing}
          onClick={() => setCameraMode('form')}
          className="flex flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-brand-500 bg-white p-10 text-center shadow-sm hover:bg-brand-50 disabled:opacity-50"
        >
          <Camera className="h-14 w-14 text-brand-600" />
          <span className="text-base font-extrabold text-stone-900">
            {analyzing ? 'Scanning blank form with Claude Vision...' : pack.uploadBlankForm}
          </span>
          <span className="text-xs font-semibold text-stone-500">
            Take live photo, upload from gallery, or test with the bundled blank paper form
          </span>
        </button>

        <CameraScanModal
          open={cameraMode === 'form'}
          title={pack.uploadBlankForm}
          subtitle="Hold the blank paper form flat or load the sample offline form"
          sampleUrl="/samples/sample-blank-paper-form.png"
          sampleLabel="Sample Blank Form"
          onClose={() => setCameraMode(null)}
          onCapture={(url) => void analyzeImage(url)}
        />
      </div>
    );
  }

  // Phase 2: Numbered overlay + side-by-side list + Voice Q&A
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl border-2 border-stone-300 bg-white">
          <img src={paperImageDataUrl} alt="Blank paper form" className="w-full object-contain" />
          {paperFields.map((pf, idx) => {
            const isCurrent = idx === activeIndex;
            const filled = Boolean(fields[pf.key]?.value);
            return (
              <button
                key={pf.order}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setPendingField(null);
                }}
                style={{
                  left: `${pf.box.x}%`,
                  top: `${pf.box.y}%`,
                  width: `${pf.box.width}%`,
                  height: `${pf.box.height}%`,
                }}
                className={`absolute flex items-center justify-start rounded border-2 px-1 transition ${
                  isCurrent
                    ? 'border-brand-600 bg-brand-500/20'
                    : filled
                      ? 'border-green-600 bg-green-500/15'
                      : 'border-amber-500 bg-amber-300/20'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white shadow ${
                    isCurrent ? 'bg-brand-600' : filled ? 'bg-green-700' : 'bg-stone-800'
                  }`}
                >
                  {pf.order}
                </span>
                {filled && (
                  <span className="ml-1 truncate rounded bg-white/90 px-1 text-[9px] font-extrabold text-green-900">
                    {fields[pf.key]?.value}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-1.5 rounded-2xl border border-stone-200 bg-white p-2.5">
          {paperFields.map((pf, idx) => {
            const val = fields[pf.key]?.value;
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={pf.order}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setPendingField(null);
                }}
                className={`flex items-center gap-2 rounded-xl p-2 text-left text-xs transition ${
                  isCurrent ? 'bg-brand-50 ring-2 ring-brand-500' : 'hover:bg-stone-50'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-extrabold text-white ${
                    val ? 'bg-trust-600' : isCurrent ? 'bg-brand-600' : 'bg-stone-400'
                  }`}
                >
                  {pf.order}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-stone-800">
                    {pack.fields[pf.key]?.label || pf.label}
                  </p>
                  <p className="truncate text-[11px] text-stone-500">{val || '—'}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {currentBox && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-3.5">
          <p className="text-xs font-extrabold text-brand-700">
            #{currentBox.order} / {paperFields.length}
          </p>
          <p className="mt-0.5 text-base font-extrabold text-stone-900">
            {pack.fields[currentBox.key]?.question || currentBox.label}
          </p>
        </div>
      )}

      {aiReply && !pendingField && (
        <div className="flex items-start gap-2.5 rounded-2xl border-2 border-blue-200 bg-blue-50 p-3.5">
          <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
          <p className="flex-1 text-sm font-bold text-blue-950">{aiReply}</p>
          <button
            type="button"
            onClick={() => speakText({ lang, text: aiReply })}
            className="rounded-full p-1.5 text-blue-700 hover:bg-blue-100"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>
      )}

      {pendingField && currentBox && (
        <div className="rounded-2xl border-2 border-trust-600 bg-trust-50 p-3.5">
          <p className="text-sm font-extrabold text-stone-900">
            {pendingField.confidence === 'low'
              ? pack.didYouSay.replace('{value}', pendingField.value)
              : `${pendingField.value} — ${pack.sahiHai}`}
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => commitField(currentBox, pendingField)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-trust-600 py-2.5 text-sm font-extrabold text-white"
            >
              <Check className="h-4 w-4" /> {pack.confirmYes}
            </button>
            <button
              type="button"
              onClick={() => setPendingField(null)}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-700"
            >
              {pack.changeBtn}
            </button>
          </div>
        </div>
      )}

      {failCount >= 2 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-900">
          {pack.twoTriesFallback}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setCameraMode('aadhaar')}
          className="flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800"
        >
          <ScanLine className="h-4 w-4 text-brand-600" />
          {pack.scanAadhaar}
        </button>
        <button
          type="button"
          onClick={() => setCameraMode('passbook')}
          className="flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800"
        >
          <ScanLine className="h-4 w-4 text-brand-600" />
          {pack.scanPassbook}
        </button>
        <button
          type="button"
          onClick={() => setKeypadOpen(true)}
          className="flex items-center justify-center gap-1 rounded-xl border border-stone-300 bg-white py-2.5 text-xs font-bold text-stone-800"
        >
          <Keyboard className="h-4 w-4 text-brand-600" />
          {pack.bigKeypad}
        </button>
      </div>

      <VoiceButton
        lang={lang}
        voiceMode={settings.voiceMode}
        disabled={analyzing}
        onResult={(t) => void handleVoiceAnswer(t)}
      />

      <button
        type="button"
        onClick={onComplete}
        className="flex items-center justify-center gap-2 rounded-2xl bg-stone-900 py-3.5 text-sm font-extrabold text-white"
      >
        {pack.next} (Read-Back)
        <ArrowRight className="h-4 w-4" />
      </button>

      <CameraScanModal
        open={cameraMode === 'aadhaar' || cameraMode === 'passbook'}
        title={cameraMode === 'passbook' ? pack.scanPassbook : pack.scanAadhaar}
        subtitle="Hold document steady inside the frame or load a sample photo"
        sampleUrl={
          cameraMode === 'passbook'
            ? '/samples/sample-bank-passbook.png'
            : '/samples/sample-aadhaar-card.png'
        }
        sampleLabel={cameraMode === 'passbook' ? 'Sample Passbook' : 'Sample Aadhaar'}
        onClose={() => setCameraMode(null)}
        onCapture={(url) => {
          if (cameraMode === 'aadhaar' || cameraMode === 'passbook') {
            void handleDocScan(cameraMode, url);
          }
        }}
      />

      {currentBox && (
        <BigKeypadModal
          open={keypadOpen}
          label={pack.fields[currentBox.key]?.label || currentBox.label}
          validationType={currentBox.validationType || 'text'}
          initialValue={fields[currentBox.key]?.value || ''}
          onClose={() => setKeypadOpen(false)}
          onSubmit={(val) => {
            setKeypadOpen(false);
            commitField(currentBox, {
              value: val,
              wordsHeard: 'Keypad',
              confidence: 'high',
            });
          }}
        />
      )}
    </div>
  );
}
