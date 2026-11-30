export interface NotifyRequest {
  channel: 'sms' | 'whatsapp_voice' | 'saathi';
  to?: string;
  body: string;
  confirmationNumber?: string;
}

export interface NotifyResponse {
  ok: boolean;
  mode: 'live' | 'mock';
  channel: 'sms' | 'whatsapp_voice' | 'saathi';
  sid?: string;
  message: string;
}

function isConfigured(val?: string): val is string {
  return Boolean(val && val.trim() && !val.trim().startsWith('your_'));
}

function normalizePhoneE164(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('+') && trimmed.replace(/\D/g, '').length >= 10) {
    return `+${trimmed.replace(/\D/g, '')}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return null;
}

export function getTwilioStatus() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN || process.env.SMS_API_KEY;
  const fromSms = process.env.TWILIO_PHONE_NUMBER;
  const fromWa = process.env.TWILIO_WHATSAPP_NUMBER;

  return {
    smsConfigured: isConfigured(sid) && isConfigured(token) && isConfigured(fromSms),
    whatsappConfigured: isConfigured(sid) && isConfigured(token) && isConfigured(fromWa),
  };
}

/**
 * Sends real SMS / WhatsApp messages via Twilio REST API when credentials are configured.
 * Automatically falls back to Mock mode (toast-only) when Twilio env vars are unset.
 */
export async function sendTwilioNotification(req: NotifyRequest): Promise<NotifyResponse> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || process.env.SMS_API_KEY)?.trim();
  const fromSms = process.env.TWILIO_PHONE_NUMBER?.trim();
  const fromWa = (process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886').trim();
  const saathiPhone = process.env.SAATHI_PHONE?.trim();

  const targetRaw = req.channel === 'saathi' ? saathiPhone : req.to;
  const targetE164 = normalizePhoneE164(targetRaw);

  const hasAuth = isConfigured(accountSid) && isConfigured(authToken);

  if (req.channel === 'whatsapp_voice') {
    if (!hasAuth || !isConfigured(fromWa) || !targetE164) {
      return {
        ok: true,
        mode: 'mock',
        channel: req.channel,
        message: `Mock WhatsApp Voice queued for ${targetRaw || 'user'} (Twilio WhatsApp not configured).`,
      };
    }

    const fromField = fromWa.startsWith('whatsapp:') ? fromWa : `whatsapp:${fromWa}`;
    const toField = `whatsapp:${targetE164}`;
    return await postTwilioMessage(accountSid!, authToken!, fromField, toField, req.body, req.channel);
  }

  // SMS or Saathi SMS alert
  if (!hasAuth || !isConfigured(fromSms) || !targetE164) {
    const label = req.channel === 'saathi' ? 'JanVani Saathi alert' : 'SMS';
    return {
      ok: true,
      mode: 'mock',
      channel: req.channel,
      message: `Mock ${label} sent to ${targetRaw || 'registered number'} (Twilio SMS not configured).`,
    };
  }

  return await postTwilioMessage(accountSid!, authToken!, fromSms!, targetE164, req.body, req.channel);
}

async function postTwilioMessage(
  accountSid: string,
  authToken: string,
  from: string,
  to: string,
  body: string,
  channel: NotifyRequest['channel']
): Promise<NotifyResponse> {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
  const authHeader = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`;

  const form = new URLSearchParams({ From: from, To: to, Body: body });

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    const data = (await res.json()) as { sid?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        mode: 'mock',
        channel,
        message: `Twilio error (${res.status}): ${data.message || 'Failed to send'} — fell back to mock.`,
      };
    }

    return {
      ok: true,
      mode: 'live',
      channel,
      sid: data.sid,
      message: `Twilio ${channel === 'whatsapp_voice' ? 'WhatsApp' : 'SMS'} sent to ${to} (SID: ${data.sid}).`,
    };
  } catch (err) {
    return {
      ok: false,
      mode: 'mock',
      channel,
      message: `Twilio network error (${err instanceof Error ? err.message : 'unknown'}) — fell back to mock.`,
    };
  }
}
