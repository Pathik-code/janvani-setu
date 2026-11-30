export type LangCode = 'hi' | 'bho' | 'mai' | 'or' | 'ta' | 'kn';

export type VoiceInputMode = 'wispr' | 'browser';

export type AIProvider = 'auto' | 'gemini' | 'openai' | 'claude';

export type SchemeId = 'pm_kisan' | 'crop_insurance' | 'mgnrega';

export type FormRoute = 'paper' | 'online';

export type Confidence = 'high' | 'medium' | 'low';

export type FieldValidationType = 'text' | 'aadhaar' | 'mobile' | 'ifsc' | 'land' | 'account' | 'number';

export interface ExtractedField {
  value: string;
  wordsHeard: string;
  confidence: Confidence;
  confirmed?: boolean;
  checkerVerify?: boolean;
  /** For land fields, stores converted hectare string and local display */
  landMeta?: {
    localValue: number;
    unit: 'katha' | 'bigha' | 'acre' | 'hectare' | 'decimal';
    hectares: number | null;
    districtKnown: boolean;
    districtUsed?: string;
  };
}

export interface FormFieldDef {
  key: string;
  validationType: FieldValidationType;
  required: boolean;
  canScan?: ('aadhaar' | 'passbook')[];
  /** If true, value is masked to last 4 digits everywhere */
  maskLast4?: boolean;
}

export interface PaperFieldBox {
  order: number;
  key: string;
  label: string;
  validationType?: FieldValidationType;
  /** Percentage coordinates (0–100) relative to the form image */
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface AppSettings {
  voiceMode: VoiceInputMode;
  aiProvider: AIProvider;
  aiModel: string;
}

export interface SessionState {
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  lang: LangCode;
  problemText: string;
  schemeId: SchemeId | null;
  route: FormRoute | null;
  fields: Record<string, ExtractedField>;
  paperImageDataUrl: string | null;
  paperFields: PaperFieldBox[];
  confirmationNumber: string | null;
  settings: AppSettings;
}

export interface AIRequestPayload {
  action: 'match_scheme' | 'extract_field' | 'analyze_paper_form' | 'scan_document';
  lang: LangCode;
  text?: string;
  schemeId?: SchemeId;
  targetField?: string;
  targetQuestion?: string;
  existingFields?: Record<string, string>;
  imageBase64?: string;
  documentType?: 'aadhaar' | 'passbook';
  provider?: AIProvider;
  model?: string;
}

export interface AIResponsePayload {
  ok: boolean;
  mode: 'live';
  providerUsed: string;
  modelUsed: string;
  notice?: string;
  reply?: string;
  schemeId?: SchemeId;
  fields?: Record<string, ExtractedField>;
  paperFields?: PaperFieldBox[];
  needsClarification?: boolean;
  message?: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'info' | 'success' | 'warning';
}
