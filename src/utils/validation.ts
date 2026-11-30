import type { FieldValidationType } from '../types';

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Always mask Aadhaar to the last 4 digits.
 */
export function maskAadhaar(raw: string): string {
  const digits = digitsOnly(raw);
  if (digits.length < 4) return raw;
  const last4 = digits.slice(-4);
  return `XXXX XXXX ${last4}`;
}

export interface ValidationResult {
  valid: boolean;
  normalized: string;
  errorKey?: string;
}

export function validateFieldValue(
  type: FieldValidationType,
  rawValue: string
): ValidationResult {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', errorKey: 'Empty value' };
  }

  if (type === 'aadhaar') {
    // Allow already-masked XXXX XXXX 1234 or full 12 digits
    if (/^X{4}\s?X{4}\s?\d{4}$/i.test(trimmed)) {
      return { valid: true, normalized: maskAadhaar(trimmed) };
    }
    const digits = digitsOnly(trimmed);
    if (digits.length !== 12) {
      return { valid: false, normalized: trimmed, errorKey: 'Aadhaar must be 12 digits' };
    }
    return { valid: true, normalized: maskAadhaar(digits) };
  }

  if (type === 'mobile') {
    const digits = digitsOnly(trimmed);
    if (digits.length !== 10) {
      return { valid: false, normalized: trimmed, errorKey: 'Mobile number must be 10 digits' };
    }
    return { valid: true, normalized: digits };
  }

  if (type === 'ifsc') {
    const clean = trimmed.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9]{11}$/.test(clean)) {
      return { valid: false, normalized: clean, errorKey: 'IFSC must be 11 characters' };
    }
    return { valid: true, normalized: clean };
  }

  return { valid: true, normalized: trimmed };
}

/**
 * Formats long numbers into spoken digit groups (e.g. "9876 543 210" -> "9 8 7 6, 5 4 3, 2 1 0")
 * so speechSynthesis reads them clearly instead of as millions/crores.
 */
export function formatNumberForSpeech(raw: string): string {
  // Handle masked Aadhaar cleanly: read only last 4 digits in pairs
  if (/^X{4}/i.test(raw)) {
    const last4 = digitsOnly(raw).slice(-4);
    return `last four digits ${last4.split('').join(' ')}`;
  }

  const digits = digitsOnly(raw);
  if (digits.length >= 6) {
    // Group into chunks of 3-4 digits separated by pauses
    const groups: string[] = [];
    for (let i = 0; i < digits.length; i += 3) {
      groups.push(digits.slice(i, i + 3).split('').join(' '));
    }
    return groups.join(', ');
  }

  // IFSC or alphanumeric code: spell out characters
  if (/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(raw.trim())) {
    return raw.trim().toUpperCase().split('').join(' ');
  }

  return raw;
}

export function isAffirmative(text: string): boolean {
  const norm = text.trim().toLowerCase();
  return /\b(haan|han|ha|yes|ok|okay|sahi|sahi hai|sahi ba|thik|theek|ji)\b|हाँ|हा|हँ|सही|ठीक|ஆம்|ಹೌದು|ହଁ/i.test(
    norm
  );
}

export function isNegative(text: string): boolean {
  const norm = text.trim().toLowerCase();
  return /\b(nahi|nahin|no|galat|badlo|change)\b|नहीं|नहि|गलत|बदल|இல்லை|ಇಲ್ಲ|ନା/i.test(norm);
}

/**
 * Parses a field index spoken during Read-Back ("2", "number 3", "do").
 */
export function parseFieldNumberSpoken(text: string): number | null {
  const numMatch = text.match(/\b(\d{1,2})\b/);
  if (numMatch) return parseInt(numMatch[1], 10);

  const wordMap: Record<string, number> = {
    ek: 1, एक: 1, one: 1,
    do: 2, दो: 2, two: 2,
    teen: 3, तीन: 3, three: 3,
    char: 4, chaar: 4, चार: 4, four: 4,
    panch: 5, paanch: 5, पांच: 5, पाँच: 5, five: 5,
    chhah: 6, che: 6, छह: 6, six: 6,
    saat: 7, सात: 7, seven: 7,
    aath: 8, आठ: 8, eight: 8,
    nau: 9, नौ: 9, nine: 9,
    das: 10, दस: 10, ten: 10,
  };

  for (const token of text.toLowerCase().split(/[\s,।.]+/)) {
    if (wordMap[token]) return wordMap[token];
  }
  return null;
}

/**
 * Counts meaningful words for the noise check ("under 3 words or no field").
 */
export function wordCount(text: string): number {
  return text
    .trim()
    .split(/[\s,।.!?]+/)
    .filter(Boolean).length;
}
