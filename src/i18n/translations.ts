import type { LanguageCode } from '../types';

export interface LanguageMeta {
  code: LanguageCode;
  nativeName: string;
  englishName: string;
  bcp47: string;
  browserSupportNote: string;
  sampleChips: Array<{ label: string; script: string }>;
  sampleCorrection: string;
}

export const LANGUAGES: Record<LanguageCode, LanguageMeta> = {
  mr: {
    code: 'mr',
    nativeName: 'मराठी',
    englishName: 'Marathi',
    bcp47: 'mr-IN',
    browserSupportNote: 'Live speech recognition works best in Chrome / Edge. Typed fallback and sample chips work on all browsers.',
    sampleChips: [
      {
        label: 'Demo: Rekha Jadhav (BP 150/100)',
        script: 'Rekha Jadhav, saatva mahina chal raha hai, BP 150 by 100, pairon mein sujan hai, iron ki goli di hai.',
      },
      {
        label: 'Marathi: Sneha Patil (ANC)',
        script: 'आज सातारा वार्ड 3 मध्ये स्नेहा पाटील, वय 24 वर्षे, आठव्या महिन्याची तपासणी. संमती घेतली. रक्तदाब 128/82 आहे. आयर्न गोळ्या दिल्या, 7 दिवसांनी फॉलो-अप.',
      },
    ],
    sampleCorrection: 'BP 150 by 100 nahi, 146 by 94 aahe ani age 27 aahe.',
  },
  hi: {
    code: 'hi',
    nativeName: 'हिन्दी',
    englishName: 'Hindi',
    bcp47: 'hi-IN',
    browserSupportNote: 'Live Hindi & Hinglish recognition supported in Chrome / Edge. Typed box and samples work everywhere.',
    sampleChips: [
      {
        label: 'Demo: Rekha Jadhav (BP 150/100)',
        script: 'Rekha Jadhav, saatva mahina chal raha hai, BP 150 by 100, pairon mein sujan hai, iron ki goli di hai.',
      },
      {
        label: 'Hindi: Kavita Devi (ANC)',
        script: 'आज रामपुर वार्ड 2 में कविता देवी, उम्र 28 साल, का सातवें महीने का चेकअप किया। सहमति ली गई। बीपी 144 बटा 94 है और सिरदर्द है। आयरन और कैल्शियम की गोलियां दी हैं।',
      },
    ],
    sampleCorrection: 'बीपी 144 बटा 94 नहीं, 148 बटा 92 है और 2 दिन बाद फॉलो-अप लिखें।',
  },
  or: {
    code: 'or',
    nativeName: 'ଓଡ଼ିଆ',
    englishName: 'Odia',
    bcp47: 'or-IN',
    browserSupportNote: 'Browser speech recognition support for Odia varies by device; server AI audio or typed/sample fallback is always ready.',
    sampleChips: [
      {
        label: 'Odia: Laxmi Behera (PNC)',
        script: 'ଆଜି କଟକ ସେକ୍ଟର 4 ରେ ଲକ୍ଷ୍ମୀ ବେହେରା, ବୟସ 25 ବର୍ଷ, ପ୍ରସବ ପରବର୍ତ୍ତୀ ଭିଜିଟ୍। ସମ୍ମତି ନିଆଯାଇଛି। ବିପି 118/78 ଅଛି। ଓଆରଏସ୍ ଏବଂ ଆଇରନ୍ ବଟିକା ଦିଆଯାଇଛି। 14 ଦିନ ପରେ ଫଲୋଅପ୍।',
      },
      {
        label: 'Demo: Rekha Jadhav (BP 150/100)',
        script: 'Rekha Jadhav, saatva mahina chal raha hai, BP 150 by 100, pairon mein sujan hai, iron ki goli di hai.',
      },
    ],
    sampleCorrection: 'ବିପି 118/78 ନୁହେଁ 124/80 ଅଛି ଏବଂ ଜ୍ୱର ନାହିଁ।',
  },
  en: {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    bcp47: 'en-US',
    browserSupportNote: 'Full live voice & audio capture supported in Chrome and Edge on HTTPS or localhost.',
    sampleChips: [
      {
        label: 'Demo: Rekha Jadhav (BP 150/100)',
        script: 'Rekha Jadhav, saatva mahina chal raha hai, BP 150 by 100, pairon mein sujan hai, iron ki goli di hai.',
      },
      {
        label: 'English: Meena Kumari (ANC)',
        script: 'Visited Meena Kumari, age 29, in Rampur Ward 1 for fifth month ANC checkup. Verbal consent obtained. BP 136 over 86 with mild dizziness. Provided IFA tablets. Follow-up in 5 days.',
      },
    ],
    sampleCorrection: 'Blood pressure was 142 over 90 and added Calcium tablets.',
  },
};

export interface UIStrings {
  tabHome: string;
  tabPatients: string;
  tabVoice: string;
  tabFollowups: string;
  tabProfile: string;
  startVoiceVisit: string;
  offlineLabel: string;
  onlineLabel: string;
  waitingSync: string;
  syncNow: string;
  selectLanguage: string;
  tapToSpeak: string;
  listeningNow: string;
  stopAndExtract: string;
  processingSpeech: string;
  typedFallbackLabel: string;
  extractRecord: string;
  capturedTranscript: string;
  clarificationsNeeded: string;
  voiceCorrectionTitle: string;
  applyCorrection: string;
  patientMemoryTitle: string;
  riskAlertTitle: string;
  nonDiagnosticNotice: string;
  consentLabel: string;
  confirmAndSave: string;
  saveOffline: string;
  listenSummary: string;
}

export const UI_COPY: Record<LanguageCode, UIStrings> = {
  en: {
    tabHome: 'Home',
    tabPatients: 'Patients',
    tabVoice: 'Voice',
    tabFollowups: 'Follow-ups',
    tabProfile: 'Profile',
    startVoiceVisit: 'Start a Voice Visit',
    offlineLabel: 'Offline Mode',
    onlineLabel: 'Online',
    waitingSync: 'Waiting to sync',
    syncNow: 'Sync Now',
    selectLanguage: 'Choose Speaking Language',
    tapToSpeak: 'Tap Microphone to Record Visit',
    listeningNow: 'Listening… Speak naturally in your language',
    stopAndExtract: 'Stop & Extract Record',
    processingSpeech: 'Transcribing & structuring visit fields…',
    typedFallbackLabel: 'Typed Visit Note or Sample Fallback (No mic needed)',
    extractRecord: 'Extract Visit Details',
    capturedTranscript: 'Captured Transcript',
    clarificationsNeeded: 'Uncertain or Missing Fields — Please Clarify',
    voiceCorrectionTitle: 'Correct by Voice or Text',
    applyCorrection: 'Apply Correction',
    patientMemoryTitle: 'Patient Memory — Previous Confirmed Visit',
    riskAlertTitle: 'Configured Warning-Sign Alert (Human Review Required)',
    nonDiagnosticNotice: 'Decision-support reminder only. Does not diagnose or prescribe treatment — contact an authorised ANM / PHC clinician.',
    consentLabel: 'Patient / family verbal consent obtained for recording and follow-up.',
    confirmAndSave: 'Confirm & Save Visit',
    saveOffline: 'Confirm & Save Locally (Offline Queue)',
    listenSummary: 'Read Summary Aloud',
  },
  mr: {
    tabHome: 'मुख्यपृष्ठ',
    tabPatients: 'रुग्ण',
    tabVoice: 'आवाज नोंद',
    tabFollowups: 'फॉलो-अप',
    tabProfile: 'प्रोफाइल',
    startVoiceVisit: 'आवाजाद्वारे भेट नोंदवा',
    offlineLabel: 'ऑफलाइन मोड',
    onlineLabel: 'ऑनलाइन',
    waitingSync: 'सिंक बाकी',
    syncNow: 'आता सिंक करा',
    selectLanguage: 'बोलण्याची भाषा निवडा',
    tapToSpeak: 'रेकॉर्ड करण्यासाठी माइक टॅप करा',
    listeningNow: 'ऐकत आहे… आपल्या भाषेत नैसर्गिकपणे बोला',
    stopAndExtract: 'थांबवा आणि माहिती काढा',
    processingSpeech: 'आवाज ऐकून नोंद तयार होत आहे…',
    typedFallbackLabel: 'लिहून किंवा नमुना नोंद वापरा (माइकशिवाय)',
    extractRecord: 'भेट तपशील काढा',
    capturedTranscript: 'नोंदवलेले संभाषण',
    clarificationsNeeded: 'अस्पष्ट किंवा राहिलेली माहिती — कृपया तपासा',
    voiceCorrectionTitle: 'बोलून किंवा लिहून दुरुस्त करा',
    applyCorrection: 'दुरुस्ती लागू करा',
    patientMemoryTitle: 'रुग्णाची मागील नोंद (Patient Memory)',
    riskAlertTitle: 'सुपरवायझर तपासणी सूचना (मानवी रिव्ह्यू आवश्यक)',
    nonDiagnosticNotice: 'ही केवळ मदतीसाठी सूचना आहे — वैद्यकीय निदान किंवा औषध सल्ला नाही. अधिकृत ANM / डॉक्टरांचा सल्ला घ्या.',
    consentLabel: 'रुग्ण किंवा कुटुंबाची मौखिक संमती घेतली आहे.',
    confirmAndSave: 'खात्री करा आणि जतन करा',
    saveOffline: 'खात्री करून ऑफलाइन जतन करा',
    listenSummary: 'सारांश ऐका',
  },
  hi: {
    tabHome: 'होम',
    tabPatients: 'मरीज',
    tabVoice: 'वॉइस नोट',
    tabFollowups: 'फॉलो-अप',
    tabProfile: 'प्रोफाइल',
    startVoiceVisit: 'बोलकर भेंट दर्ज करें',
    offlineLabel: 'ऑफलाइन मोड',
    onlineLabel: 'ऑनलाइन',
    waitingSync: 'सिंक बाकी',
    syncNow: 'अभी सिंक करें',
    selectLanguage: 'बोलने की भाषा चुनें',
    tapToSpeak: 'रिकॉर्ड करने के लिए माइक दबाएं',
    listeningNow: 'सुन रहे हैं… अपनी भाषा में स्वाभाविक रूप से बोलें',
    stopAndExtract: 'रोकें और विवरण निकालें',
    processingSpeech: 'बातचीत से रिकॉर्ड तैयार हो रहा है…',
    typedFallbackLabel: 'लिखकर या उदाहरण नोट से दर्ज करें (बिना माइक के भी)',
    extractRecord: 'भेंट विवरण निकालें',
    capturedTranscript: 'दर्ज की गई बातचीत',
    clarificationsNeeded: 'अस्पष्ट या छूटी जानकारी — कृपया जांचें',
    voiceCorrectionTitle: 'बोलकर या लिखकर सुधारें',
    applyCorrection: 'सुधार लागू करें',
    patientMemoryTitle: 'पिछली पक्की भेंट (Patient Memory)',
    riskAlertTitle: 'चेतावनी संकेत — मानव समीक्षा आवश्यक',
    nonDiagnosticNotice: 'यह केवल सहायता सूचना है — कोई चिकित्सीय निदान या दवा सलाह नहीं। अधिकृत ANM / डॉक्टर से संपर्क करें।',
    consentLabel: 'मरीज / परिवार से रिकॉर्डिंग और फॉलो-अप की मौखिक सहमति ली गई है।',
    confirmAndSave: 'पुष्टि करें और सहेजें',
    saveOffline: 'पुष्टि करें और ऑफलाइन सहेजें',
    listenSummary: 'सारांश सुनें',
  },
  or: {
    tabHome: 'ହୋମ୍',
    tabPatients: 'ରୋଗୀ',
    tabVoice: 'ଭଏସ୍',
    tabFollowups: 'ଫଲୋଅପ୍',
    tabProfile: 'ପ୍ରୋଫାଇଲ୍',
    startVoiceVisit: 'କହି ଭିଜିଟ୍ ରେକର୍ଡ କରନ୍ତୁ',
    offlineLabel: 'ଅଫଲାଇନ୍ ମୋଡ୍',
    onlineLabel: 'ଅନଲାଇନ୍',
    waitingSync: 'ସିଙ୍କ୍ ବାକି',
    syncNow: 'ଏବେ ସିଙ୍କ୍ କରନ୍ତୁ',
    selectLanguage: 'ଭାଷା ବାଛନ୍ତୁ',
    tapToSpeak: 'ରେକର୍ଡ କରିବାକୁ ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ',
    listeningNow: 'ଶୁଣୁଛୁ… ନିଜ ଭାଷାରେ କୁହନ୍ତୁ',
    stopAndExtract: 'ବନ୍ଦ କରି ତଥ୍ୟ ବାହାର କରନ୍ତୁ',
    processingSpeech: 'କଥାରୁ ତଥ୍ୟ ପ୍ରସ୍ତୁତ ହେଉଛି…',
    typedFallbackLabel: 'ଲେଖି କିମ୍ବା ନମୁନା ନୋଟ୍ ବ୍ୟବହାର କରନ୍ତୁ',
    extractRecord: 'ତଥ୍ୟ ବାହାର କରନ୍ତୁ',
    capturedTranscript: 'ରେକର୍ଡ ହୋଇଥିବା କଥା',
    clarificationsNeeded: 'ଅସ୍ପଷ୍ଟ କିମ୍ବା ବାକି ତଥ୍ୟ — ଦୟାକରି ଯାଞ୍ଚ କରନ୍ତୁ',
    voiceCorrectionTitle: 'କହି କିମ୍ବା ଲେଖି ସଂଶୋଧନ କରନ୍ତୁ',
    applyCorrection: 'ସଂଶୋଧନ ଲାଗୁ କରନ୍ତୁ',
    patientMemoryTitle: 'ପୂର୍ବ ନିଶ୍ଚିତ ଭିଜିଟ୍ (Patient Memory)',
    riskAlertTitle: 'ସତର୍କ ସୂଚନା — ମାନବୀୟ ସମୀକ୍ଷା ଆବଶ୍ୟକ',
    nonDiagnosticNotice: 'ଏହା କେବଳ ସହାୟତା ସୂଚନା — ଚିକିତ୍ସା ନିର୍ଣ୍ଣୟ କିମ୍ବା ଔଷଧ ନିର୍ଦ୍ଦେଶ ନୁହେଁ।',
    consentLabel: 'ରୋଗୀ / ପରିବାରଙ୍କ ମୌଖିକ ସମ୍ମତି ନିଆଯାଇଛି।',
    confirmAndSave: 'ନିଶ୍ଚିତ କରି ସେଭ୍ କରନ୍ତୁ',
    saveOffline: 'ଅଫଲାଇନରେ ସେଭ୍ କରନ୍ତୁ',
    listenSummary: 'ସାରାଂଶ ଶୁଣନ୍ତୁ',
  },
};
