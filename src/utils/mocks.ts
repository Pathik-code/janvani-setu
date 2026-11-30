import type { ToastItem } from '../types';

export type ToastDispatcher = (toast: Omit<ToastItem, 'id'>) => void;

async function dispatchNotify(
  payload: {
    channel: 'sms' | 'whatsapp_voice' | 'saathi';
    to?: string;
    body: string;
    confirmationNumber?: string;
  },
  fallbackTitle: string,
  fallbackDesc: string,
  variant: ToastItem['variant'],
  notify: ToastDispatcher
): Promise<void> {
  try {
    const res = await fetch('/api/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        ok: boolean;
        mode: 'live' | 'mock';
        message: string;
      };
      notify({
        title: data.mode === 'live' ? `${fallbackTitle} (Twilio Live)` : `${fallbackTitle} (Mock)`,
        description: data.message,
        variant: data.mode === 'live' ? 'success' : variant,
      });
      return;
    }
  } catch {
    // Offline fallback
  }

  notify({
    title: `${fallbackTitle} (Mock)`,
    description: fallbackDesc,
    variant,
  });
}

/**
 * Sends SMS via Twilio (/api/notify) when TWILIO_* env vars are set,
 * otherwise shows a clean mock toast.
 */
export function sendSms(phone: string, confirmationNumber: string, notify: ToastDispatcher): void {
  const body = `JanVani Setu: Your application is confirmed. Confirmation No: ${confirmationNumber}.`;
  void dispatchNotify(
    { channel: 'sms', to: phone, body, confirmationNumber },
    'SMS Sent',
    `Confirmation ${confirmationNumber} sent to ${phone || 'registered mobile'}.`,
    'success',
    notify
  );
}

/**
 * Sends WhatsApp summary via Twilio (/api/notify) when configured,
 * otherwise shows a clean mock toast.
 */
export function sendWhatsAppVoice(
  phone: string,
  confirmationNumber: string,
  notify: ToastDispatcher
): void {
  const body = `JanVani Setu Voice Summary: Application confirmed (${confirmationNumber}).`;
  void dispatchNotify(
    { channel: 'whatsapp_voice', to: phone, body, confirmationNumber },
    'WhatsApp Voice Summary',
    `Voice summary for ${confirmationNumber} queued for ${phone || 'WhatsApp'}.`,
    'success',
    notify
  );
}

/**
 * Alerts a JanVani Saathi via Twilio SMS (/api/notify) when configured,
 * otherwise shows a clean mock toast.
 */
export function callSaathi(reason: string, notify: ToastDispatcher): void {
  const body = `JanVani Saathi Alert: Citizen needs help with ${reason}.`;
  void dispatchNotify(
    { channel: 'saathi', body },
    'JanVani Saathi Called',
    `Connecting you to a JanVani Saathi for: ${reason}.`,
    'warning',
    notify
  );
}

/**
 * Builds a standard wa.me link for sharing the text summary via WhatsApp.
 */
export function buildWhatsAppTextLink(summaryText: string, phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  const target = digits.length === 10 ? `91${digits}` : '';
  return `https://wa.me/${target}?text=${encodeURIComponent(summaryText)}`;
}
