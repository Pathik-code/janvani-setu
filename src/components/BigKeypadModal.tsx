import { useState } from 'react';
import { Delete, Check, X } from 'lucide-react';
import type { FieldValidationType } from '../types';

interface Props {
  open: boolean;
  label: string;
  validationType: FieldValidationType;
  initialValue?: string;
  onSubmit: (value: string) => void;
  onClose: () => void;
}

/**
 * Large touch-friendly keypad offered after 2 failed voice tries.
 */
export function BigKeypadModal({
  open,
  label,
  validationType,
  initialValue = '',
  onSubmit,
  onClose,
}: Props) {
  const [value, setValue] = useState(initialValue);

  if (!open) return null;

  const isNumericOnly =
    validationType === 'mobile' || validationType === 'aadhaar' || validationType === 'number';

  const append = (ch: string) => setValue((v) => v + ch);
  const backspace = () => setValue((v) => v.slice(0, -1));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center">
      <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-stone-900">{label}</h3>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-stone-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={label}
          className="mt-3 w-full rounded-2xl border-2 border-brand-500 bg-stone-50 px-4 py-3 text-center text-2xl font-bold tracking-wider text-stone-900 focus:outline-none"
        />

        {isNumericOnly && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => append(d)}
                className="rounded-2xl bg-stone-100 py-4 text-2xl font-extrabold text-stone-900 active:bg-stone-200"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={backspace}
              className="flex items-center justify-center rounded-2xl bg-amber-100 py-4 text-amber-900 active:bg-amber-200"
              aria-label="Backspace"
            >
              <Delete className="h-7 w-7" />
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={!value.trim()}
          onClick={() => {
            onSubmit(value.trim());
            setValue('');
          }}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-trust-600 py-4 text-lg font-extrabold text-white shadow-md hover:bg-trust-700 disabled:opacity-40"
        >
          <Check className="h-6 w-6" />
          Save / सहेजें
        </button>
      </div>
    </div>
  );
}
