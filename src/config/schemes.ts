import type { FormFieldDef, SchemeId } from '../types';

export interface SchemeTemplate {
  id: SchemeId;
  portalName: string;
  portalUrlMock: string;
  fields: FormFieldDef[];
}

export const SCHEME_TEMPLATES: Record<SchemeId, SchemeTemplate> = {
  crop_insurance: {
    id: 'crop_insurance',
    portalName: 'PMFBY — Fasal Bima Portal (Mock)',
    portalUrlMock: 'https://pmfby.gov.in.mock/claim-apply',
    fields: [
      { key: 'name', validationType: 'text', required: true, canScan: ['aadhaar', 'passbook'] },
      { key: 'fatherName', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'village', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'district', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'crop', validationType: 'text', required: true },
      { key: 'landArea', validationType: 'land', required: true },
      { key: 'khasraNumber', validationType: 'number', required: true },
      { key: 'mobile', validationType: 'mobile', required: true },
      { key: 'aadhaar', validationType: 'aadhaar', required: true, canScan: ['aadhaar'], maskLast4: true },
      { key: 'ifsc', validationType: 'ifsc', required: true, canScan: ['passbook'] },
    ],
  },
  pm_kisan: {
    id: 'pm_kisan',
    portalName: 'PM-KISAN Samman Nidhi Portal (Mock)',
    portalUrlMock: 'https://pmkisan.gov.in.mock/farmer-registration',
    fields: [
      { key: 'name', validationType: 'text', required: true, canScan: ['aadhaar', 'passbook'] },
      { key: 'fatherName', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'village', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'district', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'landArea', validationType: 'land', required: true },
      { key: 'khasraNumber', validationType: 'number', required: true },
      { key: 'mobile', validationType: 'mobile', required: true },
      { key: 'aadhaar', validationType: 'aadhaar', required: true, canScan: ['aadhaar'], maskLast4: true },
      { key: 'ifsc', validationType: 'ifsc', required: true, canScan: ['passbook'] },
    ],
  },
  mgnrega: {
    id: 'mgnrega',
    portalName: 'MGNREGA Job Card Portal (Mock)',
    portalUrlMock: 'https://nrega.nic.in.mock/jobcard-request',
    fields: [
      { key: 'name', validationType: 'text', required: true, canScan: ['aadhaar', 'passbook'] },
      { key: 'village', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'fatherName', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'district', validationType: 'text', required: true, canScan: ['aadhaar'] },
      { key: 'mobile', validationType: 'mobile', required: true },
      { key: 'aadhaar', validationType: 'aadhaar', required: true, canScan: ['aadhaar'], maskLast4: true },
      { key: 'ifsc', validationType: 'ifsc', required: true, canScan: ['passbook'] },
    ],
  },
};
