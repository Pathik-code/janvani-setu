import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import type { ToastItem } from '../types';

interface Props {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: Props) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex w-[92%] max-w-md -translate-x-1/2 flex-col gap-2">
      {toasts.map((t) => {
        const colors =
          t.variant === 'success'
            ? 'border-green-600 bg-green-50 text-green-950'
            : t.variant === 'warning'
              ? 'border-amber-600 bg-amber-50 text-amber-950'
              : 'border-stone-400 bg-white text-stone-900';

        const Icon =
          t.variant === 'success'
            ? CheckCircle2
            : t.variant === 'warning'
              ? AlertTriangle
              : Info;

        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-3 rounded-2xl border-2 p-3.5 shadow-lg ${colors}`}
          >
            <Icon className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{t.title}</p>
              {t.description && <p className="mt-0.5 text-xs opacity-90">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="rounded-lg p-1 hover:bg-black/5"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
