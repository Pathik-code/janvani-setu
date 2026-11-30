import { describe, expect, it } from 'vitest';
import {
  applySelfCorrection,
  convertLandArea,
  parseHindiNumber,
} from '../config/landUnits';
import { maskAadhaar, validateFieldValue } from '../utils/validation';
import { getPack } from '../i18n';

describe('JanVani Setu — Core Rules & Validation', () => {
  it('Provides native-script i18n packs including Hindi & Bhojpuri', () => {
    const hiPack = getPack('hi');
    expect(hiPack.askProblem).toContain('समस्या');

    const bhoPack = getPack('bho');
    expect(bhoPack.fields.name.question).toContain('राउर');
    expect(bhoPack.fields.village.question).toContain('गाँव');
  });

  it('Handles Hindi fraction words & spoken self-correction', () => {
    expect(parseHindiNumber('dedh katha')).toBe(1.5);
    expect(parseHindiNumber('dhai katha')).toBe(2.5);
    expect(parseHindiNumber('sava do katha')).toBe(2.25);
    expect(parseHindiNumber('saadhe teen bigha')).toBe(3.5);
    expect(applySelfCorrection('teen katha, nahi, dhai katha')).toBe('dhai katha');
    expect(parseHindiNumber('teen katha, nahi, dhai katha')).toBe(2.5);
  });

  it('Converts Patna land units accurately and flags unknown districts as Checker to verify', () => {
    const patnaKatha = convertLandArea(2.5, 'katha', 'Patna');
    expect(patnaKatha.districtKnown).toBe(true);
    expect(patnaKatha.checkerVerify).toBe(false);
    expect(patnaKatha.hectares).toBe(0.0316);

    const patnaBigha = convertLandArea(1, 'bigha', 'Patna');
    expect(patnaBigha.hectares).toBe(0.2529);

    const unknown = convertLandArea(2.5, 'katha', 'UnknownZila');
    expect(unknown.districtKnown).toBe(false);
    expect(unknown.checkerVerify).toBe(true);
    expect(unknown.hectares).toBeNull();
  });

  it('Masks Aadhaar to last 4 digits and validates Aadhaar (12), Mobile (10), IFSC (11)', () => {
    expect(maskAadhaar('452188904821')).toBe('XXXX XXXX 4821');
    expect(validateFieldValue('aadhaar', '452188904821')).toEqual({
      valid: true,
      normalized: 'XXXX XXXX 4821',
    });
    expect(validateFieldValue('aadhaar', '12345').valid).toBe(false);

    expect(validateFieldValue('mobile', '9876543210').valid).toBe(true);
    expect(validateFieldValue('mobile', '98765').valid).toBe(false);

    expect(validateFieldValue('ifsc', 'sbin0001234')).toEqual({
      valid: true,
      normalized: 'SBIN0001234',
    });
    expect(validateFieldValue('ifsc', 'SBIN123').valid).toBe(false);
  });
});
