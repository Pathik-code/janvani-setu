import type { AIRequestPayload, AIResponsePayload } from '../types';

export interface ProviderStatusResponse {
  defaultProvider: string;
  availableProviders: {
    gemini: boolean;
    openai: boolean;
    claude: boolean;
  };
  models: {
    gemini: string[];
    openai: string[];
    claude: string[];
  };
  twilio?: {
    smsConfigured: boolean;
    whatsappConfigured: boolean;
  };
}

/**
 * Calls the single backend endpoint /api/ai.
 * Zero API keys ever exist in client code.
 */
export async function callAI(payload: AIRequestPayload): Promise<AIResponsePayload> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    throw new Error(`AI service error (${res.status})`);
  }

  return (await res.json()) as AIResponsePayload;
}

export async function fetchProviderStatus(): Promise<ProviderStatusResponse | null> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) return null;
    return (await res.json()) as ProviderStatusResponse;
  } catch {
    return null;
  }
}
