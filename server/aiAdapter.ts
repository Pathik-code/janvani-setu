import https from 'node:https';
import type {
  AIProvider,
  AIRequestPayload,
  AIResponsePayload,
  ExtractedField,
  PaperFieldBox,
  SchemeId,
} from '../src/types.ts';
import { convertLandArea, detectLandUnit, parseHindiNumber } from '../src/config/landUnits.ts';

export const AVAILABLE_MODELS = {
  claude: [
    'claude-sonnet-5-5',
    'claude-haiku-5-5',
    'claude-sonnet-4-6',
    'claude-sonnet-4-5-20250929',
  ],
  gemini: ['gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-2.5-flash'],
  openai: ['gpt-4o-mini', 'gpt-4o'],
};

const RETIRED_CLAUDE_MODELS = new Set([
  'claude-3-5-haiku-latest',
  'claude-3-5-sonnet-latest',
  'claude-3-5-sonnet',
  'claude-3-7-sonnet-latest',
  'claude-sonnet-4-20250514',
  'claude-haiku-4-5-20251001',
]);

function normalizeModel(model: string, provider: 'gemini' | 'openai' | 'claude'): string {
  const clean = model.trim();
  if (provider === 'claude' && (!clean || RETIRED_CLAUDE_MODELS.has(clean))) {
    return AVAILABLE_MODELS.claude[0];
  }
  return clean || AVAILABLE_MODELS[provider][0];
}

function isValidKey(k?: string): boolean {
  const clean = (k || '').trim();
  return Boolean(clean && !clean.startsWith('your_'));
}

function modelMatchesProvider(model: string, provider: 'gemini' | 'openai' | 'claude'): boolean {
  const m = model.toLowerCase();
  if (provider === 'claude') return m.startsWith('claude');
  if (provider === 'gemini') return m.startsWith('gemini');
  if (provider === 'openai') {
    return m.startsWith('gpt') || m.startsWith('o1') || m.startsWith('o3') || m.startsWith('o4');
  }
  return false;
}

function getAllKeys() {
  const envDefault = (process.env.LLM_PROVIDER || '').toLowerCase();
  const genericKey = (process.env.LLM_API_KEY || '').trim();

  const genericIsClaude = isValidKey(genericKey) && genericKey.startsWith('sk-ant-');
  const genericIsOpenAI =
    isValidKey(genericKey) && genericKey.startsWith('sk-') && !genericKey.startsWith('sk-ant-');
  const genericIsGemini = isValidKey(genericKey) && genericKey.startsWith('AIza');

  return {
    claude: isValidKey(process.env.ANTHROPIC_API_KEY)
      ? process.env.ANTHROPIC_API_KEY!.trim()
      : genericIsClaude || (envDefault === 'claude' && isValidKey(genericKey))
        ? genericKey
        : '',
    gemini: isValidKey(process.env.GEMINI_API_KEY)
      ? process.env.GEMINI_API_KEY!.trim()
      : genericIsGemini || (envDefault === 'gemini' && isValidKey(genericKey))
        ? genericKey
        : '',
    openai: isValidKey(process.env.OPENAI_API_KEY)
      ? process.env.OPENAI_API_KEY!.trim()
      : genericIsOpenAI || (envDefault === 'openai' && isValidKey(genericKey))
        ? genericKey
        : '',
  };
}

function resolveProviderCredentials(requestedProvider?: AIProvider): {
  provider: 'gemini' | 'openai' | 'claude' | null;
  apiKey: string;
  model: string;
  error?: string;
} {
  const envDefault = (process.env.LLM_PROVIDER || 'claude').toLowerCase();
  const genericModel = (process.env.LLM_MODEL || '').trim();
  const keys = getAllKeys();

  const pickModelFor = (p: 'gemini' | 'openai' | 'claude') =>
    genericModel && modelMatchesProvider(genericModel, p)
      ? normalizeModel(genericModel, p)
      : AVAILABLE_MODELS[p][0];

  if (requestedProvider === 'gemini' || requestedProvider === 'openai' || requestedProvider === 'claude') {
    const key = keys[requestedProvider];
    if (!key) {
      return {
        provider: null,
        apiKey: '',
        model: '',
        error: `${requestedProvider.toUpperCase()} API key is not configured in .env.`,
      };
    }
    return {
      provider: requestedProvider,
      apiKey: key,
      model: pickModelFor(requestedProvider),
    };
  }

  const order: Array<'claude' | 'gemini' | 'openai'> =
    envDefault === 'openai'
      ? ['openai', 'claude', 'gemini']
      : envDefault === 'gemini'
        ? ['gemini', 'claude', 'openai']
        : ['claude', 'gemini', 'openai'];

  for (const p of order) {
    if (keys[p]) {
      return {
        provider: p,
        apiKey: keys[p],
        model: pickModelFor(p),
      };
    }
  }

  return {
    provider: null,
    apiKey: '',
    model: '',
    error: 'No LLM API key is configured on the server. Add ANTHROPIC_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY in .env.',
  };
}

export function getProviderStatus() {
  const keys = getAllKeys();
  const defaultProvider = keys.claude
    ? 'claude'
    : keys.gemini
      ? 'gemini'
      : keys.openai
        ? 'openai'
        : 'none';

  return {
    defaultProvider,
    availableProviders: {
      gemini: Boolean(keys.gemini),
      openai: Boolean(keys.openai),
      claude: Boolean(keys.claude),
    },
    models: AVAILABLE_MODELS,
  };
}

export async function handleAIRequest(req: AIRequestPayload): Promise<AIResponsePayload> {
  const resolved = resolveProviderCredentials(req.provider);

  if (!resolved.provider) {
    return {
      ok: false,
      mode: 'live',
      providerUsed: 'none',
      modelUsed: 'none',
      message: resolved.error || 'No LLM API key configured.',
    };
  }

  const chosenModel =
    req.model?.trim() && modelMatchesProvider(req.model.trim(), resolved.provider)
      ? normalizeModel(req.model.trim(), resolved.provider)
      : resolved.model;

  const { systemPrompt, userPrompt } = buildPrompts(req);

  try {
    let rawJsonText = '';
    if (resolved.provider === 'claude') {
      rawJsonText = await callClaude(
        resolved.apiKey,
        chosenModel,
        systemPrompt,
        userPrompt,
        req.imageBase64
      );
    } else if (resolved.provider === 'gemini') {
      rawJsonText = await callGemini(
        resolved.apiKey,
        chosenModel,
        `${systemPrompt}\n\n${userPrompt}`,
        req.imageBase64
      );
    } else {
      rawJsonText = await callOpenAI(
        resolved.apiKey,
        chosenModel,
        systemPrompt,
        userPrompt,
        req.imageBase64
      );
    }

    const parsed = safeParseJson(rawJsonText);
    return normalizeLiveResponse(req, parsed, resolved.provider, chosenModel);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'LLM call failed';
    return {
      ok: false,
      mode: 'live',
      providerUsed: resolved.provider,
      modelUsed: chosenModel,
      message: `${resolved.provider.toUpperCase()} (${chosenModel}) error: ${msg}`,
    };
  }
}

const LANG_NAMES: Record<string, string> = {
  hi: 'Hindi (Devanagari)',
  bho: 'Bhojpuri (Devanagari)',
  mai: 'Maithili (Devanagari)',
  or: 'Odia (Odia script)',
  ta: 'Tamil (Tamil script)',
  kn: 'Kannada (Kannada script)',
};

function buildPrompts(req: AIRequestPayload): { systemPrompt: string; userPrompt: string } {
  const langLabel = LANG_NAMES[req.lang] || 'Hindi (Devanagari)';

  const systemPrompt = `You are JanVani Setu, a warm, patient rural Indian citizen voice assistant and strict JSON extractor.
CRITICAL RULES:
- Return ONLY compact, valid JSON (no markdown fences, no prose outside JSON, no trailing commas).
- NEVER invent field values. Only extract values explicitly stated by the user or visible in the image.
- Keep the LAST value when a speaker self-corrects (e.g. "teen katha, nahi, dhai katha" => "2.5 katha").
- Always mask Aadhaar to last 4 digits ("XXXX XXXX 1234").
- For each extracted field return: { "value": string, "wordsHeard": string, "confidence": "high"|"medium"|"low" }.
- VERY IMPORTANT — CONVERSATIONAL HELP:
  If the user does NOT answer the current question and instead asks a question, expresses confusion, or explains why they are stuck (e.g., "mujhe khasra number nahi pata", "kahan milega", "Aadhaar ghar par hai", "help me"), set "needsClarification": true, leave unprovided fields out of "fields", and write a helpful, empathetic, plain-language "reply" in ${langLabel} that directly answers their question or tells them how to get unstuck and gently guides them back to the current question.`;

  if (req.action === 'match_scheme') {
    return {
      systemPrompt,
      userPrompt: `Task: Understand the user's spoken/written message.
1. If they describe a welfare need (crop damage/rain/insurance -> "crop_insurance", farmer income support/6000 -> "pm_kisan", daily-wage work/job card/MGNREGA -> "mgnrega"), set "schemeId" and extract any mentioned fields (name, fatherName, village, district, crop, landArea, khasraNumber, mobile, aadhaar, ifsc).
2. If they are asking a question, greeting, or explaining why they are stuck instead of describing a scheme problem, omit "schemeId", set "needsClarification": true, and give a helpful "reply" in ${langLabel}.
User language: ${langLabel}
User message: ${req.text || ''}
JSON shape: { "schemeId"?: "crop_insurance"|"pm_kisan"|"mgnrega", "needsClarification": boolean, "reply": "warm helpful response in ${langLabel}", "fields": { [key]: { "value": "...", "wordsHeard": "...", "confidence": "high"|"medium"|"low" } } }`,
    };
  }

  if (req.action === 'extract_field') {
    const knownSummary = req.existingFields
      ? JSON.stringify(req.existingFields)
      : '{}';
    return {
      systemPrompt,
      userPrompt: `Task: The app just asked the user for the field "${req.targetField}" (Question asked: "${req.targetQuestion || req.targetField}").
Already collected fields: ${knownSummary}
User language: ${langLabel}
User wrote/said: ${req.text || ''}

Instructions:
- If the user provided the answer for "${req.targetField}" (and/or any other form fields like name, fatherName, village, district, crop, landArea, khasraNumber, mobile, aadhaar, ifsc), extract them in "fields", set "needsClarification": false, and write a brief confirming "reply" in ${langLabel}.
- If the user did NOT provide "${req.targetField}" and instead explained why they are stuck, asked what the term means, or asked a question, return "fields": {} (or any other fields they mentioned), set "needsClarification": true, and write a helpful, clear "reply" in ${langLabel} directly answering their concern and guiding them on how to proceed with "${req.targetField}".
JSON shape: { "needsClarification": boolean, "reply": "helpful response in ${langLabel}", "fields": { [key]: { "value": "...", "wordsHeard": "...", "confidence": "high"|"medium"|"low" } } }`,
    };
  }

  if (req.action === 'analyze_paper_form') {
    return {
      systemPrompt,
      userPrompt: `Task: Inspect this blank paper form photo carefully. Identify EVERY empty input box in top-to-bottom reading order (1, 2, 3...).
Use standard keys when they match: name, fatherName, village, district, crop, landArea, khasraNumber, mobile, aadhaar, ifsc.
Return accurate percentage coordinates (0 to 100) for each empty box's top-left (x, y) and size (width, height) relative to the full image.
JSON shape: { "reply": "short confirmation in ${langLabel}", "paperFields": [ { "order": 1, "key": "name", "label": "Applicant Name / आवेदक का नाम", "validationType": "text", "box": { "x": 43, "y": 17, "width": 50, "height": 5.4 } } ] }`,
    };
  }

  return {
    systemPrompt,
    userPrompt: `Task: Read this ${req.documentType || 'aadhaar'} document photo carefully and extract all clearly visible fields (name, fatherName, village, district, aadhaar masked to last 4 digits like "XXXX XXXX 1234", ifsc, mobile). Never invent unreadable values.
JSON shape: { "reply": "short summary of what was read in ${langLabel}", "fields": { [key]: { "value": "...", "wordsHeard": "Document Scan", "confidence": "high"|"medium"|"low" } } }`,
  };
}

interface SimpleHttpResponse {
  ok: boolean;
  status: number;
  text: string;
}

/**
 * Uses node:https with IPv4 (family: 4) + automatic retries to avoid Node 22
 * undici/IPv6 "fetch failed (ETIMEDOUT)" errors inside Docker containers.
 */
async function httpsPostJson(
  urlStr: string,
  headers: Record<string, string>,
  payload: unknown,
  retries = 2
): Promise<SimpleHttpResponse> {
  const bodyStr = JSON.stringify(payload);
  let lastErr: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await new Promise<SimpleHttpResponse>((resolve, reject) => {
        const req = https.request(
          urlStr,
          {
            method: 'POST',
            family: 4,
            timeout: 30000,
            headers: {
              ...headers,
              'Content-Type': 'application/json',
              'Content-Length': String(Buffer.byteLength(bodyStr)),
            },
          },
          (res) => {
            const chunks: Buffer[] = [];
            res.on('data', (c: Buffer) => chunks.push(c));
            res.on('end', () => {
              const status = res.statusCode ?? 0;
              resolve({
                ok: status >= 200 && status < 300,
                status,
                text: Buffer.concat(chunks).toString('utf8'),
              });
            });
          }
        );
        req.on('timeout', () => {
          req.destroy(new Error('Request timed out (30s)'));
        });
        req.on('error', reject);
        req.write(bodyStr);
        req.end();
      });

      if ((result.status === 429 || result.status >= 500) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        continue;
      }
      return result;
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('HTTPS request failed');
}

async function callGemini(
  apiKey: string,
  model: string,
  prompt: string,
  imageBase64?: string
): Promise<string> {
  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (imageBase64 && imageBase64.startsWith('data:')) {
    const { mimeType, data } = splitDataUrl(imageBase64);
    parts.push({ inline_data: { mime_type: mimeType, data } });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await httpsPostJson(url, {}, {
    contents: [{ parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status} ${res.text.slice(0, 160)}`);
  }
  const data = JSON.parse(res.text) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
}

async function callOpenAI(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  imageBase64?: string
): Promise<string> {
  const content: Array<Record<string, unknown>> = [{ type: 'text', text: userPrompt }];
  if (imageBase64 && imageBase64.startsWith('data:')) {
    content.push({ type: 'image_url', image_url: { url: imageBase64 } });
  }

  const res = await httpsPostJson(
    'https://api.openai.com/v1/chat/completions',
    { Authorization: `Bearer ${apiKey}` },
    {
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content },
      ],
    }
  );

  if (!res.ok) {
    throw new Error(`OpenAI HTTP ${res.status} ${res.text.slice(0, 160)}`);
  }
  const data = JSON.parse(res.text) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content || '{}';
}

async function callClaude(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  imageBase64?: string
): Promise<string> {
  const content: Array<Record<string, unknown>> = [];
  if (imageBase64 && imageBase64.startsWith('data:')) {
    const { mimeType, data } = splitDataUrl(imageBase64);
    if (['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(mimeType)) {
      content.push({
        type: 'image',
        source: { type: 'base64', media_type: mimeType, data },
      });
    }
  }
  content.push({ type: 'text', text: userPrompt });

  const res = await httpsPostJson(
    'https://api.anthropic.com/v1/messages',
    {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    {
      model,
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: 'user', content }],
    }
  );

  if (!res.ok) {
    throw new Error(`Claude HTTP ${res.status} ${res.text.slice(0, 180)}`);
  }
  const data = JSON.parse(res.text) as {
    content?: Array<{ type: string; text?: string }>;
  };
  return data.content?.find((c) => c.type === 'text')?.text || '{}';
}

function splitDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) return { mimeType: match[1], data: match[2] };
  return { mimeType: 'image/jpeg', data: dataUrl };
}

function safeParseJson(text: string): Record<string, unknown> {
  const cleaned = text.replace(/```json|```/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const slice = start >= 0 && end >= start ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice) as Record<string, unknown>;
}

function normalizeLiveResponse(
  req: AIRequestPayload,
  parsed: Record<string, unknown>,
  providerUsed: string,
  modelUsed: string
): AIResponsePayload {
  const rawFields = (parsed.fields as Record<string, ExtractedField> | undefined) ?? {};
  const normalizedFields: Record<string, ExtractedField> = {};

  for (const [k, field] of Object.entries(rawFields)) {
    if (!field || !field.value) continue;
    const item: ExtractedField = {
      value: String(field.value),
      wordsHeard: String(field.wordsHeard || field.value),
      confidence:
        field.confidence === 'low' || field.confidence === 'medium' ? field.confidence : 'high',
    };

    if (k === 'aadhaar') {
      const digits = item.value.replace(/\D/g, '');
      if (digits.length >= 4) {
        item.value = `XXXX XXXX ${digits.slice(-4)}`;
      }
    }

    if (k === 'landArea') {
      const unit = detectLandUnit(item.value) || 'katha';
      const num = parseHindiNumber(item.value);
      if (num !== null && num > 0) {
        const district =
          normalizedFields.district?.value ||
          rawFields.district?.value ||
          req.existingFields?.district;
        const conv = convertLandArea(num, unit, district);
        item.value = `${num} ${unit}`;
        item.checkerVerify = conv.checkerVerify;
        item.landMeta = {
          localValue: conv.localValue,
          unit: conv.unit,
          hectares: conv.hectares,
          districtKnown: conv.districtKnown,
          districtUsed: conv.districtUsed,
        };
      }
    }

    normalizedFields[k] = item;
  }

  const replyText =
    typeof parsed.reply === 'string'
      ? parsed.reply
      : typeof parsed.message === 'string'
        ? parsed.message
        : undefined;

  return {
    ok: true,
    mode: 'live',
    providerUsed,
    modelUsed,
    notice: `${providerUsed.toUpperCase()} (${modelUsed})`,
    reply: replyText,
    message: replyText,
    needsClarification: Boolean(parsed.needsClarification),
    schemeId: parsed.schemeId as SchemeId | undefined,
    fields: normalizedFields,
    paperFields: parsed.paperFields as PaperFieldBox[] | undefined,
  };
}
