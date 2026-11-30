import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Check,
  CheckCircle2,
  ClipboardCheck,
  History,
  MessageSquare,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { LANGUAGES, UI_COPY } from '../i18n/translations';
import {
  applyDeterministicCorrection,
  extractVisitDeterministically,
} from '../lib/localExtractor';
import { buildMemoryComparison, evaluateWarningRules } from '../lib/riskEngine';
import type {
  AlertRule,
  ExtractedVisitDraft,
  FollowUp,
  LanguageCode,
  OfflineQueueItem,
  Patient,
  UserAccount,
  VisitRecord,
  VisitType,
} from '../types';

interface VoiceAssistantViewProps {
  worker: UserAccount;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  patients: Patient[];
  visits: VisitRecord[];
  alertRules: AlertRule[];
  preselectedPatient?: Patient | null;
  isOffline: boolean;
  voiceReadbackEnabled: boolean;
  onConfirmSaveVisit: (item: OfflineQueueItem) => void;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + Math.max(1, days || 7));
  return d.toISOString().slice(0, 10);
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const s = String(reader.result ?? '');
      const idx = s.indexOf(',');
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export const VoiceAssistantView: React.FC<VoiceAssistantViewProps> = ({
  worker,
  language,
  onLanguageChange,
  patients,
  visits,
  alertRules,
  preselectedPatient,
  isOffline,
  voiceReadbackEnabled,
  onConfirmSaveVisit,
}) => {
  const copy = UI_COPY[language];
  const langMeta = LANGUAGES[language];

  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isCorrectingVoice, setIsCorrectingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(Array(18).fill(14));
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);

  const [liveCaption, setLiveCaption] = useState('');
  const [manualText, setManualText] = useState(
    preselectedPatient ? `${preselectedPatient.fullName}, ` : '',
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [isApplyingCorrection, setIsApplyingCorrection] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [engineUsed, setEngineUsed] = useState<string | null>(null);

  const [transcript, setTranscript] = useState('');
  const [draft, setDraft] = useState<ExtractedVisitDraft | null>(null);
  const [correctionInput, setCorrectionInput] = useState('');
  const [appliedChanges, setAppliedChanges] = useState<string[]>([]);
  const [consentChecked, setConsentChecked] = useState(false);
  const [explicitReviewChecked, setExplicitReviewChecked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [memoryLookupResult, setMemoryLookupResult] = useState<{
    patient: Patient;
    history: VisitRecord[];
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const animRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const liveCaptionRef = useRef('');
  const consentSectionRef = useRef<HTMLDivElement | null>(null);
  const correctionInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (preselectedPatient) {
      setManualText(`${preselectedPatient.fullName}, ${preselectedPatient.village}, `);
    }
  }, [preselectedPatient]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (animRef.current) cancelAnimationFrame(animRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      speechRecRef.current?.stop();
      audioCtxRef.current?.close().catch(() => {});
      if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
    };
  }, [recordedAudioUrl]);

  const matchedPatient = draft
    ? patients.find(
        (p) =>
          (draft.matchedPatientId && p.id === draft.matchedPatientId) ||
          (draft.patientName &&
            p.fullName.trim().toLowerCase() === draft.patientName.trim().toLowerCase()),
      )
    : undefined;

  const matchedHistory = matchedPatient
    ? visits
        .filter((v) => v.patientId === matchedPatient.id && v.workerConfirmed)
        .sort((a, b) => b.visitDate.localeCompare(a.visitDate))
    : [];

  const memoryDiffs = draft ? buildMemoryComparison(matchedPatient, draft) : [];
  const riskEval = draft
    ? evaluateWarningRules(draft, transcript, alertRules)
    : { riskLevel: 'routine' as const, riskFlags: [], requiresSupervisorReview: false };

  const startWaveform = (stream: MediaStream) => {
    try {
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(buf);
        const bars = Array.from({ length: 18 }, (_, i) => {
          const val = buf[i % buf.length] ?? 0;
          return Math.max(12, Math.min(100, Math.round((val / 255) * 100)));
        });
        setWaveformLevels(bars);
        animRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // AudioContext unavailable; keep subtle static bars
    }
  };

  const stopWaveform = () => {
    if (animRef.current) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setWaveformLevels(Array(18).fill(14));
  };

  const startSpeechRecognition = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.lang = langMeta.bcp47;
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          combined += `${event.results[i][0]?.transcript ?? ''} `;
        }
        const cleaned = combined.trim();
        liveCaptionRef.current = cleaned;
        setLiveCaption(cleaned);
      };
      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setErrorMsg('Microphone permission was denied. Your typed fallback and sample chips remain available.');
        }
      };
      rec.start();
      speechRecRef.current = rec;
    } catch {
      // Fallback gracefully
    }
  };

  const startRecording = async (forCorrection = false) => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        'Microphone capture is not supported in this browser. Please use Chrome/Edge or enter the visit note in the text box below.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioChunksRef.current = [];
      liveCaptionRef.current = '';
      setLiveCaption('');
      setIsPaused(false);

      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        speechRecRef.current?.stop();
        stopWaveform();
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        if (blob.size < 250 && !liveCaptionRef.current) {
          setErrorMsg('I could not hear clear speech (silence or very short audio). Please try again or type the visit note.');
          setIsRecording(false);
          setIsCorrectingVoice(false);
          return;
        }

        if (!forCorrection) {
          if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
          setRecordedAudioUrl(URL.createObjectURL(blob));
        }

        const base64 = await blobToBase64(blob);
        const capturedText = liveCaptionRef.current;

        if (forCorrection) {
          await handleApplyCorrection({
            audioBase64: base64,
            mimeType: blob.type,
            correctionText: capturedText || undefined,
          });
        } else {
          await handleExtractVisit({
            audioBase64: base64,
            mimeType: blob.type,
            transcriptOverride: capturedText || undefined,
          });
        }
      };

      recorder.start(250);
      startWaveform(stream);
      startSpeechRecognition();
      setRecordingSeconds(0);

      if (forCorrection) setIsCorrectingVoice(true);
      else setIsRecording(true);

      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg(
        'Microphone permission denied or no mic detected. You can use the typed box or sample visit chips without a microphone.',
      );
    }
  };

  const togglePauseRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setIsPaused(true);
    } else if (rec.state === 'paused') {
      rec.resume();
      setIsPaused(false);
    }
  };

  const stopRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    setIsRecording(false);
    setIsCorrectingVoice(false);
    setIsPaused(false);
  };

  const checkPatientMemoryCommand = (text: string): boolean => {
    const lower = text.toLowerCase();
    if (!/previous visit|last visit|history|show me|पिछली|मागील|ପୂର୍ବ/i.test(lower)) {
      return false;
    }
    const found = patients.find((p) => {
      const first = p.fullName.split(' ')[0]?.toLowerCase() ?? '';
      return lower.includes(p.fullName.toLowerCase()) || (first.length >= 4 && lower.includes(first));
    });
    if (!found) return false;

    const history = visits
      .filter((v) => v.patientId === found.id && v.workerConfirmed)
      .sort((a, b) => b.visitDate.localeCompare(a.visitDate));
    setMemoryLookupResult({ patient: found, history });
    return true;
  };

  const handleExtractVisit = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    transcriptOverride?: string;
  }) => {
    setErrorMsg(null);
    setAppliedChanges([]);
    setMemoryLookupResult(null);

    const textInput = (payload.transcriptOverride ?? '').trim();
    if (textInput && checkPatientMemoryCommand(textInput)) {
      return;
    }

    setIsProcessing(true);

    if (isOffline) {
      const offlineText = textInput || manualText.trim();
      if (!offlineText) {
        setErrorMsg('You are offline. Please type or use a sample visit note to save locally.');
        setIsProcessing(false);
        return;
      }
      const parsed = extractVisitDeterministically(offlineText, language, patients);
      setTranscript(offlineText);
      setDraft(parsed);
      setEngineUsed('Offline Local Parser');
      setConsentChecked(parsed.patientConsentMentioned);
      setExplicitReviewChecked(false);
      setIsProcessing(false);
      return;
    }

    try {
      const resp = await fetch('/api/voice/transcribe-extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: payload.audioBase64,
          mimeType: payload.mimeType,
          transcriptOverride: textInput || undefined,
          language,
          existingPatients: patients,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        // Preserve transcript if text existed
        if (textInput) {
          const parsed = extractVisitDeterministically(textInput, language, patients);
          setTranscript(textInput);
          setDraft(parsed);
          setEngineUsed('Local Fallback Parser');
          setErrorMsg(`${data?.error || 'Cloud AI unavailable'} — preserved transcript with local extraction.`);
          setIsProcessing(false);
          return;
        }
        throw new Error(data?.error || 'Could not transcribe or extract visit.');
      }

      const ext = data.extracted as ExtractedVisitDraft;
      setTranscript(data.transcript || textInput);
      setEngineUsed(
        data.engine === 'gemini'
          ? 'Gemini AI Extraction'
          : 'Local Multilingual Parser (No API Key)',
      );
      setDraft({
        ...ext,
        symptoms: Array.isArray(ext.symptoms) ? ext.symptoms : [],
        medicines: Array.isArray(ext.medicines) ? ext.medicines : [],
        uncertainFields: Array.isArray(ext.uncertainFields) ? ext.uncertainFields : [],
        missingFields: Array.isArray(ext.missingFields) ? ext.missingFields : [],
      });
      setConsentChecked(Boolean(ext.patientConsentMentioned));
      setExplicitReviewChecked(false);
    } catch (err) {
      // Preserve transcript if user typed or spoke via Web Speech
      if (textInput) {
        const parsed = extractVisitDeterministically(textInput, language, patients);
        setTranscript(textInput);
        setDraft(parsed);
        setEngineUsed('Local Fallback Parser');
        setErrorMsg('Network connection lost. Transcript preserved locally for offline saving.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to process voice note.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyCorrection = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    correctionText?: string;
  }) => {
    if (!draft) return;
    setIsApplyingCorrection(true);
    setErrorMsg(null);

    const textCorr = (payload.correctionText ?? '').trim();

    if (isOffline && textCorr) {
      const res = applyDeterministicCorrection(draft, textCorr, language, patients);
      setDraft(res.updatedRecord);
      setTranscript((prev) => `${prev}\n[Correction]: ${textCorr}`);
      setAppliedChanges(res.changesApplied);
      setCorrectionInput('');
      setIsApplyingCorrection(false);
      return;
    }

    try {
      const resp = await fetch('/api/voice/correct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentRecord: draft,
          audioBase64: payload.audioBase64,
          mimeType: payload.mimeType,
          correctionText: textCorr || undefined,
          language,
          existingPatients: patients,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || 'Could not apply correction.');

      if (data.updatedRecord) setDraft(data.updatedRecord);
      if (data.correctionTranscript) {
        setTranscript((prev) => `${prev}\n[Correction]: ${data.correctionTranscript}`);
      }
      setAppliedChanges(Array.isArray(data.changesApplied) ? data.changesApplied : []);
      setCorrectionInput('');
    } catch (err) {
      if (textCorr) {
        const res = applyDeterministicCorrection(draft, textCorr, language, patients);
        setDraft(res.updatedRecord);
        setAppliedChanges(res.changesApplied);
        setCorrectionInput('');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Correction failed.');
      }
    } finally {
      setIsApplyingCorrection(false);
    }
  };

  const handleReadSummaryAloud = async () => {
    if (!draft || !voiceReadbackEnabled) return;
    setIsSpeaking(true);
    const summaryText = `Recorded visit for ${draft.patientName || 'patient'}. ${
      draft.bpSystolic > 0 ? `Blood pressure ${draft.bpSystolic} over ${draft.bpDiastolic}.` : ''
    } ${draft.structuredSummary}`;

    const speakWithBrowser = () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(summaryText);
        utter.lang = langMeta.bcp47;
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utter);
      } else {
        setIsSpeaking(false);
      }
    };

    if (isOffline) {
      speakWithBrowser();
      return;
    }

    try {
      const resp = await fetch('/api/voice/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: summaryText, language }),
      });
      const data = await resp.json();
      if (resp.ok && data.audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => speakWithBrowser();
        await audio.play();
      } else {
        speakWithBrowser();
      }
    } catch {
      speakWithBrowser();
    }
  };

  const handleConfirmAndSave = () => {
    if (!draft || !consentChecked || !explicitReviewChecked || !draft.patientName.trim()) return;

    const todayIso = new Date().toISOString().slice(0, 10);
    const patientId = matchedPatient?.id ?? makeId('pat');
    const visitId = makeId('vis');
    const followUpDate = addDaysIso(draft.followUpDays || (riskEval.riskLevel === 'urgent' ? 2 : 7));
    const needsFollowUp = Boolean(draft.followUpRequired || riskEval.requiresSupervisorReview);

    const patientPayload: Patient & { isNew: boolean } = {
      isNew: !matchedPatient,
      id: patientId,
      demoCode: matchedPatient?.demoCode ?? `DEMO-${Math.floor(110 + Math.random() * 880)}`,
      workerId: worker.id,
      workerName: worker.name,
      fullName: draft.patientName.trim(),
      age: draft.patientAge || matchedPatient?.age || 25,
      village: draft.village.trim() || matchedPatient?.village || 'Shirur Ward 2',
      phone: matchedPatient?.phone ?? '90000-00000 (Demo)',
      category:
        draft.visitType === 'PNC'
          ? 'postnatal'
          : draft.visitType === 'Newborn' || draft.visitType === 'Immunization'
            ? 'infant'
            : draft.visitType === 'ANC'
              ? 'pregnant'
              : 'general',
      pregnancyStatus:
        draft.visitType === 'ANC'
          ? 'Pregnant'
          : draft.visitType === 'PNC'
            ? 'Postnatal'
            : 'General',
      pregnancyStage: draft.pregnancyStage || matchedPatient?.pregnancyStage || '',
      lastBpSystolic: draft.bpSystolic || matchedPatient?.lastBpSystolic || 0,
      lastBpDiastolic: draft.bpDiastolic || matchedPatient?.lastBpDiastolic || 0,
      lastWeightKg: draft.weightKg || matchedPatient?.lastWeightKg || 0,
      lastVisitSummary: draft.structuredSummary,
      lastVisitDate: todayIso,
      nextFollowUpDate: needsFollowUp ? followUpDate : '',
      attentionStatus: riskEval.riskLevel,
      consentObtained: true,
    };

    const visitPayload: VisitRecord = {
      id: visitId,
      patientId,
      patientName: patientPayload.fullName,
      patientDemoCode: patientPayload.demoCode,
      workerId: worker.id,
      workerName: worker.name,
      village: patientPayload.village,
      language,
      visitType: draft.visitType || 'ANC',
      transcript: transcript || draft.structuredSummary,
      structuredSummary: draft.structuredSummary,
      pregnancyStage: patientPayload.pregnancyStage,
      bpSystolic: Number(draft.bpSystolic) || 0,
      bpDiastolic: Number(draft.bpDiastolic) || 0,
      weightKg: Number(draft.weightKg) || 0,
      symptoms: draft.symptoms,
      medicines: draft.medicines,
      nutritionNotes: draft.nutritionNotes || '',
      immunizationNotes: draft.immunizationNotes || '',
      observations: draft.observations || '',
      followUpRequired: needsFollowUp,
      followUpDate: needsFollowUp ? followUpDate : '',
      followUpReason:
        draft.followUpReason ||
        riskEval.riskFlags[0] ||
        'Routine follow-up check',
      riskLevel: riskEval.riskLevel,
      riskFlags: riskEval.riskFlags,
      reviewStatus: riskEval.requiresSupervisorReview ? 'pending_review' : 'none',
      reviewedBy: '',
      reviewNotes: '',
      reviewedAt: '',
      consentConfirmed: true,
      workerConfirmed: true,
      syncStatus: isOffline ? 'waiting_to_sync' : 'synced',
      capturedOffline: isOffline,
      visitDate: todayIso,
      createdAtIso: new Date().toISOString(),
    };

    const followUpPayload: FollowUp | undefined = needsFollowUp
      ? {
          id: makeId('fup'),
          patientId,
          patientName: patientPayload.fullName,
          visitId,
          workerId: worker.id,
          workerName: worker.name,
          village: patientPayload.village,
          reason: visitPayload.followUpReason,
          dueDate: followUpDate,
          priority:
            riskEval.riskLevel === 'urgent'
              ? 'urgent'
              : riskEval.riskLevel === 'attention'
                ? 'priority'
                : 'routine',
          status: 'pending',
          completedAt: '',
        }
      : undefined;

    onConfirmSaveVisit({
      localId: makeId('q'),
      queuedAt: new Date().toISOString(),
      patientPayload,
      visitPayload,
      followUpPayload,
    });

    setDraft(null);
    setTranscript('');
    setManualText('');
    setRecordedAudioUrl(null);
    setConsentChecked(false);
    setExplicitReviewChecked(false);
    setAppliedChanges([]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Language, Voice Mic, Sample Chips & Typed Fallback */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-600">{copy.selectLanguage}</p>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => {
              const l = LANGUAGES[code];
              const active = language === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onLanguageChange(code)}
                  className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between ${
                    active
                      ? 'bg-[#101C2C] text-white border-[#101C2C] font-semibold'
                      : 'bg-[#F8F7F2] text-[#101C2C] border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span className="text-sm">{l.nativeName}</span>
                  <span className={`text-xs ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {l.englishName}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">{langMeta.browserSupportNote}</p>
        </div>

        {/* Central Microphone Interface */}
        <div className="border-t border-slate-100 pt-5 space-y-4">
          {!isRecording ? (
            <button
              type="button"
              disabled={isProcessing || isCorrectingVoice}
              onClick={() => startRecording(false)}
              className="w-full min-h-[76px] px-5 py-4 rounded-2xl bg-[#0F766E] hover:bg-[#0D655E] active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-3 transition-all disabled:opacity-60"
            >
              <Mic className="w-6 h-6 shrink-0" />
              <span>{isProcessing ? copy.processingSpeech : copy.tapToSpeak}</span>
            </button>
          ) : (
            <div className="rounded-2xl bg-[#101C2C] text-white p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#16B8A6] animate-pulse" />
                  <span>{isPaused ? 'Paused' : copy.listeningNow}</span>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-[#16B8A6]">
                  {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}
                </span>
              </div>

              {/* Live Waveform */}
              <div className="h-12 flex items-center justify-center gap-1.5" aria-hidden="true">
                {waveformLevels.map((lvl, idx) => (
                  <div
                    key={idx}
                    className="w-1.5 rounded-full bg-[#16B8A6] transition-all duration-100"
                    style={{ height: `${isPaused ? 16 : Math.max(16, lvl)}%` }}
                  />
                ))}
              </div>

              {liveCaption && (
                <p className="text-xs text-slate-200 bg-[#18283A] rounded-xl p-3 leading-relaxed">
                  {liveCaption}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={togglePauseRecording}
                  className="min-h-[46px] px-4 py-2 rounded-xl bg-[#18283A] hover:bg-slate-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  <span>{isPaused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={stopRecording}
                  className="min-h-[46px] px-4 py-2 rounded-xl bg-[#D95B5B] hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>Stop & Extract</span>
                </button>
              </div>
            </div>
          )}

          {recordedAudioUrl && !isRecording && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Recorded Audio Playback</span>
              <audio controls src={recordedAudioUrl} className="w-full h-9" />
            </div>
          )}

          {/* One-Tap Demo Sample Chips */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-600">
              One-Tap Sample Voice Chips (No mic required)
            </span>
            <div className="space-y-2">
              {langMeta.sampleChips.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isProcessing || isRecording}
                  onClick={() => {
                    setManualText(chip.script);
                    handleExtractVisit({ transcriptOverride: chip.script });
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-[#F8F7F2] hover:bg-[#DDF5ED] border border-slate-200 text-left transition-colors disabled:opacity-50"
                >
                  <div className="text-xs font-bold text-[#101C2C]">{chip.label}</div>
                  <div className="text-xs text-slate-600 line-clamp-1 mt-0.5">“{chip.script}”</div>
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  const query = "Show me Rekha's previous visit";
                  setManualText(query);
                  checkPatientMemoryCommand(query);
                }}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-left text-xs font-semibold text-[#0F766E] flex items-center gap-2"
              >
                <History className="w-4 h-4 shrink-0" />
                <span>Ask Patient Memory: “Show me Rekha’s previous visit”</span>
              </button>
            </div>
          </div>

          {/* Typed Fallback */}
          <div className="space-y-2 pt-1 border-t border-slate-100">
            <label htmlFor="typed-visit-box" className="block text-xs font-semibold text-slate-600">
              {copy.typedFallbackLabel}
            </label>
            <textarea
              id="typed-visit-box"
              rows={3}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder={langMeta.sampleChips[0]?.script}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#101C2C] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
            <button
              type="button"
              disabled={isProcessing || isRecording || !manualText.trim()}
              onClick={() => handleExtractVisit({ transcriptOverride: manualText })}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#101C2C] hover:bg-[#18283A] text-white text-sm font-semibold transition-colors disabled:opacity-40"
            >
              {copy.extractRecord}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 p-3.5 flex items-start gap-2.5 text-sm text-red-900"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-[#D95B5B]" />
            <span>{errorMsg}</span>
          </div>
        )}
      </section>

      {/* Right Column: Patient Memory Answer OR Structured Extraction & Confirmation */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
        {/* 3-Step Workflow Stepper */}
        {(() => {
          const step = !draft
            ? 1
            : consentChecked && explicitReviewChecked
              ? 3
              : 2;
          const steps = [
            { num: 1, label: 'Capture' },
            { num: 2, label: 'Clarify & Correct' },
            { num: 3, label: 'Confirm & Save' },
          ];
          return (
            <div
              aria-label="Visit workflow progress"
              className="grid grid-cols-3 gap-2 pb-4 border-b border-slate-100"
            >
              {steps.map((s) => {
                const isDone = step > s.num;
                const isCurrent = step === s.num;
                return (
                  <div
                    key={s.num}
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-2 border text-xs font-semibold transition-colors ${
                      isCurrent
                        ? 'bg-[#DDF5ED]/70 border-[#16B8A6]/50 text-[#101C2C]'
                        : isDone
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-[#F8F7F2] border-slate-200/80 text-slate-500'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 tabular-nums ${
                        isCurrent
                          ? 'bg-[#0F766E] text-white'
                          : isDone
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {isDone ? <Check className="w-3 h-3" /> : s.num}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {memoryLookupResult && !draft && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-[#0F766E]">
                <History className="w-5 h-5" />
                <h2 className="font-display text-lg font-bold text-[#101C2C]">
                  Patient Memory — {memoryLookupResult.patient.fullName}
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                {memoryLookupResult.patient.demoCode} · {memoryLookupResult.patient.village}
              </span>
            </div>

            {memoryLookupResult.history.length === 0 ? (
              <p className="text-sm text-slate-600">No confirmed prior visits found for this patient.</p>
            ) : (
              <div className="space-y-3">
                {memoryLookupResult.history.map((h) => (
                  <div key={h.id} className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-[#101C2C]">
                        Confirmed Visit · {h.visitDate} · {h.visitType}
                      </span>
                      <span className="font-mono tabular-nums font-semibold">
                        BP {h.bpSystolic}/{h.bpDiastolic} mmHg
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">{h.structuredSummary}</p>
                    {h.medicines.length > 0 && (
                      <p className="text-xs text-slate-600">
                        Recorded medicines: {h.medicines.join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!draft && !isProcessing && !memoryLookupResult && (
          <div className="py-12 px-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#DDF5ED] text-[#0F766E] flex items-center justify-center mx-auto">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#101C2C]">
              Ready to record or extract a visit
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Tap the microphone or pick a sample voice chip on the left. BolASHA extracts structured data, highlights uncertain fields, checks patient memory, and requires your confirmation before saving.
            </p>
          </div>
        )}

        {isProcessing && (
          <div className="py-12 space-y-4">
            <div className="h-5 w-52 bg-slate-200 rounded animate-pulse mx-auto" />
            <div className="h-24 w-full bg-slate-100 rounded-xl animate-pulse" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
              <div className="h-14 bg-slate-100 rounded-xl animate-pulse" />
            </div>
          </div>
        )}

        {draft && !isProcessing && (
          <div className="space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#101C2C]">
                  Review, Correct & Confirm Visit
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {langMeta.nativeName} · {draft.visitType}
                  {engineUsed ? ` · ${engineUsed}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {voiceReadbackEnabled && (
                  <button
                    type="button"
                    onClick={handleReadSummaryAloud}
                    disabled={isSpeaking}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-[#101C2C] text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4 text-[#0F766E]" />
                    <span>{isSpeaking ? 'Reading…' : copy.listenSummary}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setTranscript('');
                    setErrorMsg(null);
                  }}
                  className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-medium hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Conversational Confirmation Bubble */}
            <div className="rounded-2xl bg-[#101C2C] text-white p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#16B8A6] text-[#101C2C] flex items-center justify-center shrink-0 mt-0.5">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="space-y-1 text-sm leading-relaxed">
                  <p className="font-semibold">
                    I captured a {draft.visitType} visit for{' '}
                    <span className="text-[#16B8A6]">{draft.patientName || 'this patient'}</span>
                    {draft.bpSystolic > 0 ? ` with BP ${draft.bpSystolic}/${draft.bpDiastolic} mmHg` : ''}
                    {draft.pregnancyStage ? ` (${draft.pregnancyStage})` : ''}.
                  </p>
                  <p className="text-xs text-slate-300">
                    {draft.uncertainFields.length > 0 || draft.missingFields.length > 0
                      ? 'Please resolve the missing items below or jump straight to consent once verified.'
                      : 'All key fields look complete. Verify consent below or speak a quick correction.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pl-11">
                <button
                  type="button"
                  onClick={() =>
                    consentSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                  }
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#16B8A6] hover:bg-[#14A393] text-[#101C2C] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <span>Looks Good — Go to Consent</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => correctionInputRef.current?.focus()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#18283A] hover:bg-slate-700 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Mic className="w-3.5 h-3.5 text-[#16B8A6]" />
                  <span>Speak / Type Correction</span>
                </button>
              </div>
            </div>

            {/* Transcript */}
            <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4 space-y-1">
              <p className="text-xs font-semibold text-slate-600">{copy.capturedTranscript}</p>
              <p className="text-sm text-[#101C2C] leading-relaxed whitespace-pre-line">{transcript}</p>
            </div>

            {/* Patient Memory Comparison */}
            {matchedPatient && (
              <div className="rounded-xl bg-[#DDF5ED]/70 border border-[#16B8A6]/40 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[#101C2C]">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <History className="w-4 h-4 text-[#0F766E]" />
                    <span>{copy.patientMemoryTitle}</span>
                  </div>
                  <span className="text-xs text-slate-600 font-mono">
                    {matchedPatient.demoCode}
                  </span>
                </div>
                <ul className="space-y-1 text-xs text-slate-800 list-disc pl-5">
                  {memoryDiffs.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                  {matchedHistory[0] && matchedHistory[0].symptoms.length > 0 && (
                    <li>
                      Symptoms on {matchedHistory[0].visitDate}: {matchedHistory[0].symptoms.join(', ')}
                    </li>
                  )}
                </ul>
              </div>
            )}

            {/* Uncertain / Missing Field Clarifications + Quick-Fix Chips */}
            {(draft.uncertainFields.length > 0 || draft.missingFields.length > 0) && (
              <div className="rounded-xl bg-amber-50 border border-amber-300 p-4 space-y-3">
                <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{copy.clarificationsNeeded}</span>
                </div>
                <ul className="space-y-1.5 text-sm text-amber-950">
                  {draft.uncertainFields.map((u, i) => (
                    <li key={`u-${i}`}>
                      <span className="font-semibold">{u.field}:</span> {u.questionInWorkerLanguage}
                    </li>
                  ))}
                  {draft.missingFields.map((m, i) => (
                    <li key={`m-${i}`}>
                      <span className="font-semibold">{m.field}:</span> {m.questionInWorkerLanguage}
                    </li>
                  ))}
                </ul>

                {/* Interactive Quick-Fix Chips */}
                {(draft.bpSystolic === 0 ||
                  draft.bpDiastolic === 0 ||
                  !draft.village.trim() ||
                  draft.weightKg === 0) && (
                  <div className="pt-2 border-t border-amber-200/80 space-y-2">
                    {(draft.bpSystolic === 0 || draft.bpDiastolic === 0) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold text-amber-900 mr-1">
                          Quick-fill BP:
                        </span>
                        {[
                          [118, 76],
                          [124, 80],
                          [136, 86],
                          [144, 92],
                          [150, 100],
                        ].map(([sys, dia]) => (
                          <button
                            key={`${sys}-${dia}`}
                            type="button"
                            onClick={() => {
                              setDraft({
                                ...draft,
                                bpSystolic: sys,
                                bpDiastolic: dia,
                                missingFields: draft.missingFields.filter(
                                  (f) => !f.field.toLowerCase().includes('blood pressure') && !f.field.toLowerCase().includes('bp'),
                                ),
                                uncertainFields: draft.uncertainFields.filter(
                                  (f) => !f.field.toLowerCase().includes('blood pressure') && !f.field.toLowerCase().includes('bp'),
                                ),
                              });
                              setAppliedChanges((prev) => [`Quick-filled BP ${sys}/${dia} mmHg`, ...prev]);
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-xs font-mono font-bold text-[#101C2C] tabular-nums"
                          >
                            {sys}/{dia}
                          </button>
                        ))}
                      </div>
                    )}

                    {!draft.village.trim() && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold text-amber-900 mr-1">
                          Quick-fill Ward:
                        </span>
                        {['Shirur Ward 2', 'Rampur Ward 1', 'Satara Ward 3', 'Cuttack Sector 4'].map(
                          (ward) => (
                            <button
                              key={ward}
                              type="button"
                              onClick={() => {
                                setDraft({
                                  ...draft,
                                  village: ward,
                                  missingFields: draft.missingFields.filter(
                                    (f) => !f.field.toLowerCase().includes('village') && !f.field.toLowerCase().includes('ward'),
                                  ),
                                });
                                setAppliedChanges((prev) => [`Quick-filled village ${ward}`, ...prev]);
                              }}
                              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-xs font-semibold text-[#101C2C]"
                            >
                              {ward}
                            </button>
                          ),
                        )}
                      </div>
                    )}

                    {draft.weightKg === 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold text-amber-900 mr-1">
                          Quick-fill Weight:
                        </span>
                        {[48, 54, 60, 65].map((wt) => (
                          <button
                            key={wt}
                            type="button"
                            onClick={() => {
                              setDraft({
                                ...draft,
                                weightKg: wt,
                                missingFields: draft.missingFields.filter(
                                  (f) => !f.field.toLowerCase().includes('weight'),
                                ),
                              });
                              setAppliedChanges((prev) => [`Quick-filled weight ${wt} kg`, ...prev]);
                            }}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-xs font-mono font-bold text-[#101C2C] tabular-nums"
                          >
                            {wt} kg
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Voice or Text Correction */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#101C2C]">{copy.voiceCorrectionTitle}</h3>
                {!isCorrectingVoice ? (
                  <button
                    type="button"
                    disabled={isApplyingCorrection}
                    onClick={() => startRecording(true)}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#101C2C] text-white text-xs font-semibold hover:bg-[#18283A] inline-flex items-center gap-2"
                  >
                    <Mic className="w-4 h-4" />
                    <span>Speak Correction</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#D95B5B] text-white text-xs font-semibold inline-flex items-center gap-2"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop Correction</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  ref={correctionInputRef}
                  type="text"
                  value={correctionInput}
                  onChange={(e) => setCorrectionInput(e.target.value)}
                  placeholder="e.g., BP was 146 over 94, age is 27"
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101C2C] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
                <button
                  type="button"
                  disabled={isApplyingCorrection || !correctionInput.trim()}
                  onClick={() => handleApplyCorrection({ correctionText: correctionInput })}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#0D655E] disabled:opacity-40 whitespace-nowrap"
                >
                  {isApplyingCorrection ? 'Updating…' : copy.applyCorrection}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCorrectionInput(langMeta.sampleCorrection);
                  handleApplyCorrection({ correctionText: langMeta.sampleCorrection });
                }}
                className="text-xs font-medium text-[#0F766E] hover:underline text-left"
              >
                Try sample correction: “{langMeta.sampleCorrection}”
              </button>

              {appliedChanges.length > 0 && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-900 space-y-1">
                  {appliedChanges.map((c, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{c}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Structured Editable Form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Patient Name *
                </label>
                <input
                  type="text"
                  value={draft.patientName}
                  onChange={(e) => setDraft({ ...draft, patientName: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-semibold text-[#101C2C] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Age</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={draft.patientAge || ''}
                    onChange={(e) => setDraft({ ...draft, patientAge: Number(e.target.value) || 0 })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums text-[#101C2C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Visit Type</label>
                  <select
                    value={draft.visitType}
                    onChange={(e) => setDraft({ ...draft, visitType: e.target.value as VisitType })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm text-[#101C2C] bg-white"
                  >
                    <option value="ANC">ANC</option>
                    <option value="PNC">PNC</option>
                    <option value="Immunization">Immunization</option>
                    <option value="Newborn">Newborn</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Village / Locality
                </label>
                <input
                  type="text"
                  value={draft.village}
                  onChange={(e) => setDraft({ ...draft, village: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101C2C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Pregnancy / Care Stage
                </label>
                <input
                  type="text"
                  value={draft.pregnancyStage}
                  onChange={(e) => setDraft({ ...draft, pregnancyStage: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101C2C]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    BP Systolic
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={draft.bpSystolic || ''}
                    onChange={(e) => setDraft({ ...draft, bpSystolic: Number(e.target.value) || 0 })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums font-bold text-[#101C2C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    BP Diastolic
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={draft.bpDiastolic || ''}
                    onChange={(e) => setDraft({ ...draft, bpDiastolic: Number(e.target.value) || 0 })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums font-bold text-[#101C2C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={200}
                    value={draft.weightKg || ''}
                    onChange={(e) => setDraft({ ...draft, weightKg: Number(e.target.value) || 0 })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums text-[#101C2C]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Follow-Up (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={draft.followUpDays || 7}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        followUpRequired: true,
                        followUpDays: Number(e.target.value) || 7,
                      })
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums text-[#101C2C]"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Reported Symptoms
                </label>
                <input
                  type="text"
                  value={draft.symptoms.join(', ')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      symptoms: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101C2C]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Recorded Medicines / Supplements
                </label>
                <input
                  type="text"
                  value={draft.medicines.join(', ')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      medicines: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101C2C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nutrition Notes
                </label>
                <input
                  type="text"
                  value={draft.nutritionNotes}
                  onChange={(e) => setDraft({ ...draft, nutritionNotes: e.target.value })}
                  placeholder="Optional nutrition counseling note"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101C2C]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Worker Observations
                </label>
                <input
                  type="text"
                  value={draft.observations}
                  onChange={(e) => setDraft({ ...draft, observations: e.target.value })}
                  placeholder="Additional household note"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#101C2C]"
                />
              </div>
            </div>

            {/* Configured Warning-Sign Alert */}
            {riskEval.riskFlags.length > 0 && (
              <div
                className={`rounded-xl border p-4 space-y-2 ${
                  riskEval.riskLevel === 'urgent'
                    ? 'bg-red-50 border-red-300 text-red-950'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    {copy.riskAlertTitle} ({riskEval.riskLevel === 'urgent' ? 'Urgent Review' : 'Attention'})
                  </span>
                </div>
                <ul className="list-disc pl-5 text-sm space-y-1">
                  {riskEval.riskFlags.map((flag, i) => (
                    <li key={i}>{flag}</li>
                  ))}
                </ul>
                <p className="text-xs opacity-90 pt-1">{copy.nonDiagnosticNotice}</p>
              </div>
            )}

            {/* Mandatory Consent + Explicit Worker Confirmation */}
            <div ref={consentSectionRef} className="border-t border-slate-200 pt-4 space-y-3">
              <label className="flex items-start gap-3 min-h-[46px] p-3 rounded-xl border border-slate-200 bg-[#F8F7F2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-[#0F766E] shrink-0"
                />
                <span className="text-sm text-[#101C2C]">{copy.consentLabel}</span>
              </label>

              <label className="flex items-start gap-3 min-h-[46px] p-3 rounded-xl border border-slate-200 bg-[#F8F7F2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={explicitReviewChecked}
                  onChange={(e) => setExplicitReviewChecked(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-[#0F766E] shrink-0"
                />
                <span className="text-sm font-medium text-[#101C2C]">
                  I have reviewed the patient name, BP/vitals, and follow-up details above and confirm they are accurate.
                </span>
              </label>

              <button
                type="button"
                disabled={!consentChecked || !explicitReviewChecked || !draft.patientName.trim()}
                onClick={handleConfirmAndSave}
                className="w-full min-h-[54px] px-6 py-3.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-base flex items-center justify-center gap-2.5 transition-colors disabled:opacity-40"
              >
                {isOffline ? <WifiOff className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                <span>{isOffline ? copy.saveOffline : copy.confirmAndSave}</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
