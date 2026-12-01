import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Edit3, Volume2 } from 'lucide-react';
import type {
  AppSettings,
  ExtractedField,
  FormFieldDef,
  FormRoute,
  LangCode,
  PaperFieldBox,
  SchemeId,
} from '../types';
import { SCHEME_TEMPLATES } from '../config/schemes';
import { convertLandArea } from '../config/landUnits';
import { getPack } from '../i18n';
import { speakText } from '../utils/speech';
import {
  formatNumberForSpeech,
  isAffirmative,
  parseFieldNumberSpoken,
  validateFieldValue,
} from '../utils/validation';
import { VoiceButton } from './VoiceButton';
import { BigKeypadModal } from './BigKeypadModal';
import type { ToastDispatcher } from '../utils/mocks';

interface Props {
  lang: LangCode;
  schemeId: SchemeId;
  route: FormRoute;
  settings: AppSettings;
  fields: Record<string, ExtractedField>;
  paperImageDataUrl?: string | null;
  paperFields?: PaperFieldBox[];
  onUpdateFields: (next: Record<string, ExtractedField>) => void;
  onConfirmAll: () => void;
  notify: ToastDispatcher;
}

export function Step5ReadBack({
  lang,
  schemeId,
  route,
  settings,
  fields,
  paperImageDataUrl,
  paperFields = [],
  onUpdateFields,
  onConfirmAll,
  notify,
}: Props) {
  const pack = getPack(lang);
  const template = SCHEME_TEMPLATES[schemeId];
  const [editingField, setEditingField] = useState<FormFieldDef | null>(null);

  const orderedItems = useMemo(() => {
    return template.fields.map((def, idx) => {
      const f = fields[def.key];
      let displayValue = f?.value || '—';
      let speechValue = f?.value || 'empty';
      let checkerVerify = Boolean(f?.checkerVerify);

      if (def.key === 'landArea' && f?.landMeta) {
        const { localValue, unit, hectares, districtKnown } = f.landMeta;
        if (districtKnown && hectares !== null) {
          displayValue = `${localValue} ${unit} (${hectares} hectare)`;
          speechValue = `${localValue} ${unit}, yaani ${hectares} hectare`;
        } else {
          displayValue = `${localValue} ${unit}`;
          speechValue = `${localValue} ${unit}`;
          checkerVerify = true;
        }
      } else if (
        f?.value &&
        (def.validationType === 'mobile' ||
          def.validationType === 'aadhaar' ||
          def.validationType === 'ifsc' ||
          def.validationType === 'number')
      ) {
        speechValue = formatNumberForSpeech(f.value);
      }

      return {
        index: idx + 1,
        def,
        field: f,
        label: pack.fields[def.key]?.label || def.key,
        plainExplain: pack.fields[def.key]?.plainExplain || '',
        displayValue,
        speechValue,
        checkerVerify,
      };
    });
  }, [template.fields, fields, pack.fields]);

  const readAllAloud = () => {
    const lines = orderedItems.map(
      (item) => `${item.index}. ${item.label}: ${item.speechValue}.`
    );
    lines.push(pack.sahiHai);
    speakText({ lang, text: lines.join(' ') });
  };

  const handleVoiceCommand = (text: string) => {
    if (isAffirmative(text)) {
      onConfirmAll();
      return;
    }
    const num = parseFieldNumberSpoken(text);
    if (num && num >= 1 && num <= orderedItems.length) {
      const target = orderedItems[num - 1];
      setEditingField(target.def);
      return;
    }
    notify({
      title: pack.readBackTitle,
      description: pack.readBackHint,
      variant: 'info',
    });
  };

  const handleSaveEdit = (def: FormFieldDef, newVal: string) => {
    const check = validateFieldValue(def.validationType, newVal);
    if (!check.valid) {
      notify({ title: 'Check Value', description: check.errorKey, variant: 'warning' });
      return;
    }

    const updated: Record<string, ExtractedField> = {
      ...fields,
      [def.key]: {
        value: check.normalized,
        wordsHeard: 'Edited',
        confidence: 'high',
        confirmed: true,
      },
    };

    if (def.key === 'district' && updated.landArea?.landMeta) {
      const lm = updated.landArea.landMeta;
      const conv = convertLandArea(lm.localValue, lm.unit, check.normalized);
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
    setEditingField(null);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between rounded-2xl border border-brand-100 bg-brand-50 p-4">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900">{pack.readBackTitle}</h2>
          <p className="text-xs font-semibold text-stone-600">{pack.readBackHint}</p>
        </div>
        <button
          type="button"
          onClick={readAllAloud}
          className="flex items-center gap-1.5 rounded-2xl bg-brand-600 px-3.5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-brand-700"
        >
          <Volume2 className="h-4 w-4" />
          {pack.playAllReadBack}
        </button>
      </div>

      {/* Annotated Paper Form Thumbnail for Family / Bank Checkers */}
      {route === 'paper' && paperImageDataUrl && paperFields.length > 0 && (
        <div className="relative overflow-hidden rounded-2xl border-2 border-stone-300 bg-white shadow-sm">
          <img src={paperImageDataUrl} alt="Annotated paper form" className="w-full object-contain" />
          {paperFields.map((pf) => {
            const val = fields[pf.key]?.value;
            return (
              <div
                key={pf.order}
                style={{
                  left: `${pf.box.x}%`,
                  top: `${pf.box.y}%`,
                  width: `${pf.box.width}%`,
                  height: `${pf.box.height}%`,
                }}
                className="absolute flex items-center rounded border-2 border-green-600 bg-green-500/10 px-1"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-700 text-[10px] font-extrabold text-white">
                  {pf.order}
                </span>
                {val && (
                  <span className="ml-1 truncate rounded bg-white/95 px-1 text-[10px] font-extrabold text-stone-900">
                    {val}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Numbered Cards for Family / Bank Checkers */}
      <div className="flex flex-col gap-2">
        {orderedItems.map((item) => (
          <div
            key={item.def.key}
            className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-900 text-base font-extrabold text-white">
              {item.index}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-xs font-bold text-stone-500">{item.label}</p>
                {item.checkerVerify && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                    <AlertTriangle className="h-3 w-3" />
                    {pack.checkerVerifyBadge}
                  </span>
                )}
              </div>
              <p className="truncate text-base font-extrabold text-stone-900">
                {item.displayValue}
              </p>
              {item.plainExplain && item.def.key === 'khasraNumber' && (
                <p className="text-[11px] text-stone-500">{item.plainExplain}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                speakText({ lang, text: `${item.index}. ${item.label}: ${item.speechValue}` })
              }
              className="rounded-xl p-2 text-stone-500 hover:bg-stone-100"
              aria-label={`Read ${item.label}`}
            >
              <Volume2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setEditingField(item.def)}
              className="rounded-xl bg-stone-100 p-2 text-stone-700 hover:bg-stone-200"
              aria-label={`Edit ${item.label}`}
            >
              <Edit3 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Confirm Button */}
      <button
        type="button"
        onClick={onConfirmAll}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-trust-600 py-4 text-lg font-extrabold text-white shadow-md hover:bg-trust-700"
      >
        <Check className="h-6 w-6" />
        {pack.confirmYes}
      </button>

      {/* ONE BIG VOICE BUTTON ("sahi hai" or field number) */}
      <VoiceButton
        lang={lang}
        voiceMode={settings.voiceMode}
        onResult={handleVoiceCommand}
      />

      {editingField && (
        <BigKeypadModal
          open
          label={pack.fields[editingField.key]?.label || editingField.key}
          validationType={editingField.validationType}
          initialValue={fields[editingField.key]?.value || ''}
          onClose={() => setEditingField(null)}
          onSubmit={(val) => handleSaveEdit(editingField, val)}
        />
      )}
    </div>
  );
}
