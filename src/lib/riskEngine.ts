import type { AlertRule, ExtractedVisitDraft, Patient, RiskLevel } from '../types';
import { INITIAL_ALERT_RULES } from './demoSeedData';

const MATERNAL_WARNING_KEYWORDS = [
  'headache',
  'blurred vision',
  'vision',
  'swelling',
  'swelling in feet',
  'sujan',
  'soojan',
  'edema',
  'bleeding',
  'convulsion',
  'seizure',
  'dizziness',
  'reduced fetal',
  'सिरदर्द',
  'सूजन',
  'धुंधला',
  'चक्कर',
  'रक्तस्राव',
  'डोकेदुखी',
  'सूज',
  'मुंडबिंधा',
  'ମୁଣ୍ଡବିନ୍ଧା',
  'ଫୁଲା',
  'ରକ୍ତସ୍ରାବ',
];

const FEVER_URGENT_KEYWORDS = [
  'high fever',
  'fever',
  'breathless',
  'not feeding',
  'lethargic',
  'बुखार',
  'ताप',
  'ଜ୍ୱର',
];

export interface RiskEvaluationResult {
  riskLevel: RiskLevel;
  riskFlags: string[];
  requiresSupervisorReview: boolean;
}

export function evaluateWarningRules(
  draft: Pick<ExtractedVisitDraft, 'visitType' | 'bpSystolic' | 'bpDiastolic' | 'symptoms' | 'structuredSummary'>,
  transcript: string,
  rules: AlertRule[],
): RiskEvaluationResult {
  const activeRules = rules.length > 0 ? rules : INITIAL_ALERT_RULES;
  const flags: string[] = [];
  let highestLevel: RiskLevel = 'routine';

  const escalate = (level: 'attention' | 'urgent') => {
    if (level === 'urgent') highestLevel = 'urgent';
    else if (level === 'attention' && highestLevel === 'routine') highestLevel = 'attention';
  };

  const combinedText = `${draft.symptoms.join(' ')} ${draft.structuredSummary} ${transcript}`.toLowerCase();

  const bpRule = activeRules.find((r) => r.code === 'HIGH_BP' && r.enabled);
  if (bpRule && (draft.bpSystolic > 0 || draft.bpDiastolic > 0)) {
    const sysLimit = bpRule.bpSystolicThreshold || 140;
    const diaLimit = bpRule.bpDiastolicThreshold || 90;
    if (draft.bpSystolic >= sysLimit || draft.bpDiastolic >= diaLimit) {
      flags.push(
        `BP ${draft.bpSystolic}/${draft.bpDiastolic} mmHg exceeds ${sysLimit}/${diaLimit} threshold — Contact authorised ANM / PHC clinician`,
      );
      escalate(bpRule.severity);
    }
  }

  const maternalRule = activeRules.find((r) => r.code === 'MATERNAL_WARNING' && r.enabled);
  if (maternalRule && MATERNAL_WARNING_KEYWORDS.some((kw) => combinedText.includes(kw))) {
    flags.push('Maternal warning sign reported (swelling, headache, dizziness, or bleeding) — Supervisor human review required');
    escalate(maternalRule.severity);
  }

  const feverRule = activeRules.find((r) => r.code === 'FEVER_NEWBORN' && r.enabled);
  if (feverRule && FEVER_URGENT_KEYWORDS.some((kw) => combinedText.includes(kw))) {
    flags.push('Fever or newborn warning sign reported — Prioritize timely clinical review');
    escalate(feverRule.severity);
  }

  const missingBpRule = activeRules.find((r) => r.code === 'MISSING_ANC_VITALS' && r.enabled);
  if (missingBpRule && draft.visitType === 'ANC' && (draft.bpSystolic === 0 || draft.bpDiastolic === 0)) {
    flags.push('ANC visit recorded without Blood Pressure reading — Capture BP on follow-up');
    escalate(missingBpRule.severity);
  }

  return {
    riskLevel: highestLevel,
    riskFlags: flags,
    requiresSupervisorReview: flags.length > 0,
  };
}

export function buildMemoryComparison(previousPatient: Patient | undefined, draft: ExtractedVisitDraft): string[] {
  if (!previousPatient) return [];
  const diffs: string[] = [];

  if (previousPatient.lastBpSystolic > 0 && draft.bpSystolic > 0) {
    const sysDelta = draft.bpSystolic - previousPatient.lastBpSystolic;
    const diaDelta = draft.bpDiastolic - previousPatient.lastBpDiastolic;
    const sysSign = sysDelta > 0 ? `+${sysDelta}` : `${sysDelta}`;
    const diaSign = diaDelta > 0 ? `+${diaDelta}` : `${diaDelta}`;
    diffs.push(
      `Confirmed record (${previousPatient.lastVisitDate}): BP ${previousPatient.lastBpSystolic}/${previousPatient.lastBpDiastolic} mmHg → Today: ${draft.bpSystolic}/${draft.bpDiastolic} mmHg (${sysSign}/${diaSign}).`,
    );
  }

  if (previousPatient.pregnancyStage && draft.pregnancyStage && previousPatient.pregnancyStage !== draft.pregnancyStage) {
    diffs.push(`Stage progressed from "${previousPatient.pregnancyStage}" (${previousPatient.lastVisitDate}) to "${draft.pregnancyStage}".`);
  }

  if (previousPatient.lastVisitSummary) {
    diffs.push(`Previous confirmed summary (${previousPatient.lastVisitDate}): ${previousPatient.lastVisitSummary}`);
  }

  return diffs;
}
