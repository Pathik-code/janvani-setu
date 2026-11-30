export interface DistrictLandRule {
  district: string;
  aliases: string[];
  sqFtPerKatha: number;
  kathaPerBigha: number;
}

/**
 * District land-unit conversion table.
 * Unknown districts keep the local value and mark "Checker to verify".
 */
export const DISTRICT_LAND_TABLE: DistrictLandRule[] = [
  {
    district: 'Patna',
    aliases: ['patna', 'पटना', 'patnaa'],
    sqFtPerKatha: 1361.25,
    kathaPerBigha: 20,
  },
  {
    district: 'Nalanda',
    aliases: ['nalanda', 'नालंदा', 'नालन्दा'],
    sqFtPerKatha: 1361.25,
    kathaPerBigha: 20,
  },
  {
    district: 'Gaya',
    aliases: ['gaya', 'गया'],
    sqFtPerKatha: 1361.25,
    kathaPerBigha: 20,
  },
  {
    district: 'Muzaffarpur',
    aliases: ['muzaffarpur', 'मुजफ्फरपुर', 'मुज़फ़्फ़रपुर'],
    sqFtPerKatha: 1901,
    kathaPerBigha: 20,
  },
  {
    district: 'Darbhanga',
    aliases: ['darbhanga', 'दरभंगा'],
    sqFtPerKatha: 1764,
    kathaPerBigha: 20,
  },
  {
    district: 'West Champaran',
    aliases: ['west champaran', 'पश्चिम चंपारण', 'bettiah', 'बेतिया'],
    sqFtPerKatha: 3267,
    kathaPerBigha: 20,
  },
];

const SQ_FT_PER_HECTARE = 107639.104;
const SQ_FT_PER_ACRE = 43560;
const SQ_FT_PER_DECIMAL = 435.6;

/**
 * Basic Hindi/Hinglish number word map (1..20) used alongside fraction modifiers.
 */
const HINDI_BASE_NUMBERS: Record<string, number> = {
  ek: 1, एक: 1,
  do: 2, दो: 2,
  teen: 3, tin: 3, तीन: 3,
  char: 4, chaar: 4, चार: 4,
  panch: 5, paanch: 5, पांच: 5, पाँच: 5,
  chhah: 6, che: 6, chhe: 6, छह: 6, छः: 6,
  saat: 7, sat: 7, सात: 7,
  aath: 8, ath: 8, आठ: 8,
  nau: 9, नौ: 9,
  das: 10, दस: 10,
  gyarah: 11, ग्यारह: 11,
  barah: 12, बारह: 12,
  pandrah: 15, पंद्रह: 15,
  bees: 20, बीस: 20,
};

/**
 * Parses Hindi/Hinglish fraction words in code:
 * - dedh = 1.5
 * - dhai = 2.5
 * - sava + N = N + 0.25 (sava alone = 1.25)
 * - saadhe + N = N + 0.5
 * - Also handles self-correction ("teen katha, nahi, dhai katha" -> keeps last value)
 */
export function parseHindiNumber(rawText: string): number | null {
  const cleaned = applySelfCorrection(rawText).toLowerCase();

  // Check explicit "sava <num>" or "सवा <num>"
  const savaMatch = cleaned.match(/(?:sava|sawa|सवा)\s+([a-z\u0900-\u097f]+|\d+)/i);
  if (savaMatch) {
    const base = parseTokenToNum(savaMatch[1]);
    if (base !== null) return base + 0.25;
  }
  if (/\b(?:sava|sawa)\b|सवा/i.test(cleaned)) {
    return 1.25;
  }

  // Check explicit "saadhe <num>" or "साढ़े <num>"
  const saadheMatch = cleaned.match(/(?:saadhe|sadhe|saade|sade|साढ़े|साढे)\s+([a-z\u0900-\u097f]+|\d+)/i);
  if (saadheMatch) {
    const base = parseTokenToNum(saadheMatch[1]);
    if (base !== null) return base + 0.5;
  }

  // Standalone dhai = 2.5, dedh = 1.5
  if (/\b(?:dhai|dhaai|adai)\b|ढाई|अढ़ाई/i.test(cleaned)) {
    return 2.5;
  }
  if (/\b(?:dedh|derh)\b|डेढ़|डेढ/i.test(cleaned)) {
    return 1.5;
  }

  // Numeric literal (take the last number in case of self-correction)
  const numericMatches = cleaned.match(/\d+(?:\.\d+)?/g);
  if (numericMatches && numericMatches.length > 0) {
    return parseFloat(numericMatches[numericMatches.length - 1]);
  }

  // Word numbers (take the last matched number word)
  const tokens = cleaned.split(/[\s,।.]+/);
  let lastVal: number | null = null;
  for (const tok of tokens) {
    const val = HINDI_BASE_NUMBERS[tok];
    if (val !== undefined) lastVal = val;
  }
  return lastVal;
}

function parseTokenToNum(token: string): number | null {
  if (/^\d+(?:\.\d+)?$/.test(token)) return parseFloat(token);
  return HINDI_BASE_NUMBERS[token.toLowerCase()] ?? null;
}

/**
 * Handles spoken self-correction: "teen katha, nahi, dhai katha" -> "dhai katha".
 */
export function applySelfCorrection(text: string): string {
  const markers = [
    /\b(?:nahi|nahin|sorry|galti se|matlab|maaf|actually|no)\b/gi,
    /(?:नहीं|नहि|गलती से|माफ़|मतलब)/g,
  ];
  let segment = text.trim();
  for (const regex of markers) {
    const parts = segment.split(regex);
    if (parts.length > 1) {
      const lastNonEmpty = [...parts]
        .reverse()
        .map((p) => p.replace(/^[\s,।.;:-]+/, '').trim())
        .find((p) => p.length > 0);
      if (lastNonEmpty) segment = lastNonEmpty;
    }
  }
  return segment;
}

export type LandUnit = 'katha' | 'bigha' | 'acre' | 'hectare' | 'decimal';

export function detectLandUnit(rawText: string): LandUnit | null {
  const text = applySelfCorrection(rawText).toLowerCase();
  if (/katha|kattha|कट्ठा|कठा|कठ्ठा/i.test(text)) return 'katha';
  if (/bigha|बीघा|बिघा/i.test(text)) return 'bigha';
  if (/hectare|हेक्टेयर/i.test(text)) return 'hectare';
  if (/acre|एकड़|एकड/i.test(text)) return 'acre';
  if (/decimal|डिसमिल|डेसीमल/i.test(text)) return 'decimal';
  return null;
}

export function findDistrictRule(district?: string): DistrictLandRule | null {
  if (!district) return null;
  const norm = district.trim().toLowerCase();
  return (
    DISTRICT_LAND_TABLE.find(
      (r) =>
        r.district.toLowerCase() === norm ||
        r.aliases.some((a) => norm.includes(a.toLowerCase()))
    ) ?? null
  );
}

export interface LandConversionResult {
  localValue: number;
  unit: LandUnit;
  hectares: number | null;
  districtKnown: boolean;
  districtUsed?: string;
  checkerVerify: boolean;
  formattedBoth: string;
}

/**
 * Converts local land measurement into hectares using the district config table.
 * If district is unknown for katha/bigha, keeps local value and marks "Checker to verify".
 */
export function convertLandArea(
  localValue: number,
  unit: LandUnit,
  district?: string
): LandConversionResult {
  if (unit === 'hectare') {
    const h = round4(localValue);
    return {
      localValue,
      unit,
      hectares: h,
      districtKnown: true,
      checkerVerify: false,
      formattedBoth: `${localValue} hectare`,
    };
  }

  if (unit === 'acre') {
    const h = round4((localValue * SQ_FT_PER_ACRE) / SQ_FT_PER_HECTARE);
    return {
      localValue,
      unit,
      hectares: h,
      districtKnown: true,
      checkerVerify: false,
      formattedBoth: `${localValue} acre (${h} hectare)`,
    };
  }

  if (unit === 'decimal') {
    const h = round4((localValue * SQ_FT_PER_DECIMAL) / SQ_FT_PER_HECTARE);
    return {
      localValue,
      unit,
      hectares: h,
      districtKnown: true,
      checkerVerify: false,
      formattedBoth: `${localValue} decimal (${h} hectare)`,
    };
  }

  const rule = findDistrictRule(district);
  if (!rule) {
    return {
      localValue,
      unit,
      hectares: null,
      districtKnown: false,
      checkerVerify: true,
      formattedBoth: `${localValue} ${unit} (Checker to verify)`,
    };
  }

  const sqFt =
    unit === 'katha'
      ? localValue * rule.sqFtPerKatha
      : localValue * rule.kathaPerBigha * rule.sqFtPerKatha;

  const hectares = round4(sqFt / SQ_FT_PER_HECTARE);
  return {
    localValue,
    unit,
    hectares,
    districtKnown: true,
    districtUsed: rule.district,
    checkerVerify: false,
    formattedBoth: `${localValue} ${unit} (${hectares} hectare)`,
  };
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
