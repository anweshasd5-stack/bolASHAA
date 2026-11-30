import type { ExtractedVisitDraft, LanguageCode, Patient, VisitType } from '../types';

const MONTH_WORDS: Record<string, string> = {
  pahila: '1st month',
  first: '1st month',
  dusra: '2nd month',
  second: '2nd month',
  teesra: '3rd month',
  third: '3rd month',
  chautha: '4th month',
  fourth: '4th month',
  panchva: '5th month',
  fifth: '5th month',
  chhatha: '6th month',
  sixth: '6th month',
  saatva: '7th month (28 weeks)',
  satva: '7th month (28 weeks)',
  seventh: '7th month (28 weeks)',
  सातवें: '7th month (28 weeks)',
  सातवा: '7th month (28 weeks)',
  सातव्या: '7th month (28 weeks)',
  आठव्या: '8th month (32 weeks)',
  आठवें: '8th month (32 weeks)',
  eighth: '8th month (32 weeks)',
  aathva: '8th month (32 weeks)',
  nauva: '9th month (36 weeks)',
  ninth: '9th month (36 weeks)',
  छठे: '6th month (24 weeks)',
  सहाव्या: '6th month (24 weeks)',
};

const SYMPTOM_MATCHERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /sujan|soojan|सूजन|सूज|swelling|edema|ଫୁଲା/i, label: 'Swelling in feet' },
  { pattern: /sir\s*dard|sirdard|सिरदर्द|डोकेदुखी|headache|ମୁଣ୍ଡବିନ୍ଧା/i, label: 'Headache' },
  { pattern: /chakkar|चक्कर|dizziness|giddiness/i, label: 'Dizziness' },
  { pattern: /dhundhla|धुंधला|blurred\s*vision/i, label: 'Blurred vision' },
  { pattern: /bleeding|रक्तस्राव|blood\s*loss|ରକ୍ତସ୍ରାବ/i, label: 'Vaginal bleeding' },
  { pattern: /bukhar|बुखार|ताप|fever|ଜ୍ୱର/i, label: 'Fever' },
  { pattern: /thakan|थकान|थकवा|fatigue|tiredness/i, label: 'Fatigue' },
  { pattern: /kamjori|कमजोरी|weakness/i, label: 'Weakness' },
  { pattern: /ulti|उल्टी|vomiting|nausea/i, label: 'Nausea / vomiting' },
];

const MEDICINE_MATCHERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /iron|ifa|आयरन|आयर्न|ଆଇରନ୍/i, label: 'Iron (IFA) tablets' },
  { pattern: /calcium|कैल्शियम|कॅल्शियम/i, label: 'Calcium tablets' },
  { pattern: /folic|फॉलिक/i, label: 'Folic acid' },
  { pattern: /ors|ओआरएस|ଓଆରଏସ୍/i, label: 'ORS packets' },
  { pattern: /paracetamol|पैरासिटामोल/i, label: 'Paracetamol' },
];

function questionText(lang: LanguageCode, en: string, hi: string, mr: string, or: string): string {
  if (lang === 'hi') return hi;
  if (lang === 'mr') return mr;
  if (lang === 'or') return or;
  return en;
}

export function extractVisitDeterministically(
  rawText: string,
  language: LanguageCode,
  patients: Patient[],
): ExtractedVisitDraft {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 1. Match known synthetic patient
  let matchedPatient = patients.find((p) => lower.includes(p.fullName.toLowerCase()));
  if (!matchedPatient) {
    matchedPatient = patients.find((p) => {
      const first = p.fullName.split(' ')[0]?.toLowerCase();
      return first && first.length >= 4 && lower.includes(first);
    });
  }

  // 2. Extract name fallback from beginning before comma if unmatched
  let patientName = matchedPatient?.fullName ?? '';
  if (!patientName) {
    const firstChunk = text.split(/[,।\n]/)[0]?.trim() ?? '';
    if (firstChunk && firstChunk.split(/\s+/).length <= 4 && !/\d/.test(firstChunk)) {
      patientName = firstChunk;
    }
  }

  // 3. Blood pressure
  const bpMatch = text.match(/(?:bp|blood\s*pressure|बीपी|रक्तदाब|ବିପି)?\s*(\d{2,3})\s*(?:\/|by|over|बटा|बट्टा)\s*(\d{2,3})/i);
  const bpSystolic = bpMatch ? Number(bpMatch[1]) : 0;
  const bpDiastolic = bpMatch ? Number(bpMatch[2]) : 0;

  // 4. Weight
  const wtMatch = text.match(/(\d{2,3}(?:\.\d)?)\s*(?:kg|kilo|किलो)/i);
  const weightKg = wtMatch ? Number(wtMatch[1]) : matchedPatient?.lastWeightKg ?? 0;

  // 5. Age
  const ageMatch = text.match(/(?:age|उम्र|वय|ବୟସ)\s*[:\-]?\s*(\d{2})/i);
  const patientAge = ageMatch ? Number(ageMatch[1]) : matchedPatient?.age ?? 0;

  // 6. Village
  let village = matchedPatient?.village ?? '';
  if (!village) {
    const wardMatch = text.match(/([A-Za-z\u0900-\u097F\u0B00-\u0B7F]+\s+(?:Ward|Sector|वार्ड|सेक्टर|ସେକ୍ଟର)\s*\d+)/i);
    if (wardMatch) village = wardMatch[1];
  }

  // 7. Pregnancy stage & visit type
  let pregnancyStage = matchedPatient?.pregnancyStage ?? '';
  for (const [token, stage] of Object.entries(MONTH_WORDS)) {
    if (lower.includes(token)) {
      pregnancyStage = stage;
      break;
    }
  }
  const weekMatch = text.match(/(\d{1,2})\s*(?:weeks|wks|हफ्ते|आठवडे)/i);
  if (weekMatch) {
    pregnancyStage = `${weekMatch[1]} weeks`;
  }

  let visitType: VisitType = 'ANC';
  if (/postnatal|प्रसव|pnc|delivery|बाळंतपण/i.test(text)) visitType = 'PNC';
  else if (/immuniz|vaccine|टीका|लसीकरण/i.test(text)) visitType = 'Immunization';
  else if (/newborn|नवजात|शिशु|ଶିଶୁ/i.test(text)) visitType = 'Newborn';
  else if (!pregnancyStage && !/anc|mahina|महिना|महीने|गर्भ/i.test(text)) visitType = 'General';

  // 8. Symptoms & Medicines
  const symptoms = SYMPTOM_MATCHERS.filter((m) => m.pattern.test(text)).map((m) => m.label);
  const medicines = MEDICINE_MATCHERS.filter((m) => m.pattern.test(text)).map((m) => m.label);

  // 9. Follow-up days
  const followDaysMatch = text.match(/(\d{1,2})\s*(?:days|दिन|दिवसांनी|ଦିନ)/i);
  const followUpDays = followDaysMatch ? Number(followDaysMatch[1]) : bpSystolic >= 140 ? 2 : 7;
  const followUpRequired = Boolean(followDaysMatch || bpSystolic >= 140 || symptoms.length > 0);

  // 10. Clarifications / uncertain fields
  const uncertainFields: ExtractedVisitDraft['uncertainFields'] = [];
  const missingFields: ExtractedVisitDraft['missingFields'] = [];

  if (!patientName) {
    missingFields.push({
      field: 'Patient Name',
      questionInWorkerLanguage: questionText(
        language,
        'What is the patient’s full name?',
        'मरीज का पूरा नाम क्या है?',
        'रुग्णाचे पूर्ण नाव काय आहे?',
        'ରୋଗୀଙ୍କ ପୂରା ନାମ କ’ଣ?',
      ),
    });
  }

  if (bpSystolic === 0 || bpDiastolic === 0) {
    missingFields.push({
      field: 'Blood Pressure',
      questionInWorkerLanguage: questionText(
        language,
        'Please confirm today’s blood pressure reading (for example, 120 over 80).',
        'कृपया आज की बीपी रीडिंग बताएं (जैसे 120 बटा 80)।',
        'कृपया आजचा रक्तदाब (BP) सांगा (उदा. 120/80).',
        'ଦୟାକରି ଆଜିର ବିପି (BP) କେତେ ଅଛି କୁହନ୍ତୁ।',
      ),
    });
  } else if (bpSystolic > 220 || bpSystolic < 70 || bpDiastolic < 40) {
    uncertainFields.push({
      field: 'Blood Pressure',
      reason: `Unusual BP reading (${bpSystolic}/${bpDiastolic})`,
      questionInWorkerLanguage: questionText(
        language,
        `I heard ${bpSystolic} over ${bpDiastolic}. Did you say ${bpSystolic} or another number?`,
        `क्या आपने बीपी ${bpSystolic} बटा ${bpDiastolic} कहा? कृपया पुष्टि करें।`,
        `तुम्ही रक्तदाब ${bpSystolic}/${bpDiastolic} सांगितला का? कृपया खात्री करा.`,
        `ଆପଣ ବିପି ${bpSystolic}/${bpDiastolic} କହିଲେ କି? ଦୟାକରି ନିଶ୍ଚିତ କରନ୍ତୁ।`,
      ),
    });
  }

  if (!village) {
    missingFields.push({
      field: 'Village / Ward',
      questionInWorkerLanguage: questionText(
        language,
        'Which village or ward was this visit recorded in?',
        'यह भेंट किस गाँव या वार्ड में हुई?',
        'ही भेट कोणत्या गावात किंवा वार्डात झाली?',
        'ଏହି ଭିଜିଟ୍ କେଉଁ ଗାଁ ବା ୱାର୍ଡରେ ହୋଇଥିଲା?',
      ),
    });
  }

  const consentMentioned = /consent|सहमति|संमती|ସମ୍ମତି/i.test(text);

  const summaryParts = [
    `${visitType} visit for ${patientName || 'patient'}`,
    pregnancyStage ? `(${pregnancyStage})` : '',
    bpSystolic > 0 ? `with BP ${bpSystolic}/${bpDiastolic} mmHg` : '',
    symptoms.length > 0 ? `reporting ${symptoms.join(', ').toLowerCase()}` : 'with no warning symptoms reported',
    medicines.length > 0 ? `and recorded ${medicines.join(', ')}` : '',
  ].filter(Boolean);

  return {
    matchedPatientId: matchedPatient?.id ?? '',
    patientName,
    patientAge,
    village,
    visitType,
    pregnancyStage,
    bpSystolic,
    bpDiastolic,
    weightKg,
    symptoms,
    medicines,
    nutritionNotes: /diet|poshan|पोषण|आहार|nutrition/i.test(text) ? 'Nutrition counseling discussed' : '',
    immunizationNotes: /tt|td|tetanus|vaccine|टीका|लस/i.test(text) ? 'Immunization checked during visit' : '',
    observations: '',
    followUpRequired,
    followUpDays,
    followUpReason:
      bpSystolic >= 140 || symptoms.length > 0
        ? 'Human clinical review & repeat BP / symptom check'
        : 'Routine scheduled home checkup',
    structuredSummary: `${summaryParts.join(' ')}.`,
    patientConsentMentioned: consentMentioned,
    uncertainFields,
    missingFields,
  };
}

export function applyDeterministicCorrection(
  current: ExtractedVisitDraft,
  correctionText: string,
  language: LanguageCode,
  patients: Patient[],
): { updatedRecord: ExtractedVisitDraft; changesApplied: string[] } {
  const next = { ...current };
  const changes: string[] = [];

  const bpMatch = correctionText.match(/(\d{2,3})\s*(?:\/|by|over|बटा|बट्टा)\s*(\d{2,3})/i);
  if (bpMatch) {
    next.bpSystolic = Number(bpMatch[1]);
    next.bpDiastolic = Number(bpMatch[2]);
    changes.push(`Blood pressure updated to ${next.bpSystolic}/${next.bpDiastolic} mmHg`);
  }

  const ageMatch = correctionText.match(/(?:age|उम्र|वय|ବୟସ|is)\s*(\d{2})/i);
  if (ageMatch) {
    next.patientAge = Number(ageMatch[1]);
    changes.push(`Age updated to ${next.patientAge} years`);
  }

  const wardMatch = correctionText.match(/(?:village|ward|गांव|गाँव|गाव|वार्ड)\s*(?:is|हैं|आहे)?\s*([A-Za-z0-9\u0900-\u097F\u0B00-\u0B7F ]{3,32})/i);
  if (wardMatch) {
    next.village = wardMatch[1].trim();
    changes.push(`Village / Ward updated to ${next.village}`);
  }

  for (const med of MEDICINE_MATCHERS) {
    if (med.pattern.test(correctionText) && !next.medicines.includes(med.label)) {
      next.medicines = [...next.medicines, med.label];
      changes.push(`Added recorded medicine: ${med.label}`);
    }
  }

  for (const sym of SYMPTOM_MATCHERS) {
    if (sym.pattern.test(correctionText) && !next.symptoms.includes(sym.label)) {
      next.symptoms = [...next.symptoms, sym.label];
      changes.push(`Added symptom: ${sym.label}`);
    }
  }

  const daysMatch = correctionText.match(/(\d{1,2})\s*(?:days|दिन|दिवसांनी|ଦିନ)/i);
  if (daysMatch) {
    next.followUpRequired = true;
    next.followUpDays = Number(daysMatch[1]);
    changes.push(`Follow-up updated to ${next.followUpDays} days`);
  }

  if (changes.length === 0) {
    const parsed = extractVisitDeterministically(correctionText, language, patients);
    if (parsed.patientName && parsed.patientName !== next.patientName) {
      next.patientName = parsed.patientName;
      changes.push(`Patient name updated to ${next.patientName}`);
    } else {
      next.observations = next.observations ? `${next.observations}; ${correctionText}` : correctionText;
      changes.push('Added note to worker observations');
    }
  }

  // Clear resolved missing/uncertain fields
  next.missingFields = next.missingFields.filter((m) => {
    if (m.field === 'Blood Pressure' && next.bpSystolic > 0) return false;
    if (m.field === 'Village / Ward' && next.village) return false;
    if (m.field === 'Patient Name' && next.patientName) return false;
    return true;
  });
  next.uncertainFields = next.uncertainFields.filter((u) => {
    if (u.field === 'Blood Pressure' && next.bpSystolic >= 70 && next.bpSystolic <= 220) return false;
    return true;
  });

  return { updatedRecord: next, changesApplied: changes };
}
