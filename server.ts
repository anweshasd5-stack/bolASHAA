import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  applyDeterministicCorrection,
  extractVisitDeterministically,
} from './src/lib/localExtractor.ts';
import type { LanguageCode, Patient } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_LANGUAGES = new Set(['en', 'hi', 'mr', 'or']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/webm;codecs=opus',
  'audio/ogg',
  'audio/ogg;codecs=opus',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
]);

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  mr: 'Marathi (मराठी)',
  or: 'Odia (ଓଡ଼ିଆ)',
};

const MAX_AUDIO_BASE64_LEN = 12 * 1024 * 1024;
const MAX_TEXT_LEN = 5000;

function getOptionalGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeMimeType(raw?: string): string {
  if (!raw || typeof raw !== 'string') return 'audio/webm';
  const base = raw.split(';')[0].trim().toLowerCase();
  if (ALLOWED_AUDIO_MIMES.has(raw.toLowerCase())) return base;
  if (ALLOWED_AUDIO_MIMES.has(base)) return base;
  return 'audio/webm';
}

const extractionResponseSchema = {
  type: Type.OBJECT,
  properties: {
    matchedPatientId: { type: Type.STRING },
    patientName: { type: Type.STRING },
    patientAge: { type: Type.NUMBER },
    village: { type: Type.STRING },
    visitType: { type: Type.STRING },
    pregnancyStage: { type: Type.STRING },
    bpSystolic: { type: Type.NUMBER },
    bpDiastolic: { type: Type.NUMBER },
    weightKg: { type: Type.NUMBER },
    symptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
    medicines: { type: Type.ARRAY, items: { type: Type.STRING } },
    nutritionNotes: { type: Type.STRING },
    immunizationNotes: { type: Type.STRING },
    observations: { type: Type.STRING },
    followUpRequired: { type: Type.BOOLEAN },
    followUpDays: { type: Type.NUMBER },
    followUpReason: { type: Type.STRING },
    structuredSummary: { type: Type.STRING },
    patientConsentMentioned: { type: Type.BOOLEAN },
    uncertainFields: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: { type: Type.STRING },
          reason: { type: Type.STRING },
          questionInWorkerLanguage: { type: Type.STRING },
        },
        required: ['field', 'reason', 'questionInWorkerLanguage'],
      },
    },
    missingFields: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: { type: Type.STRING },
          questionInWorkerLanguage: { type: Type.STRING },
        },
        required: ['field', 'questionInWorkerLanguage'],
      },
    },
  },
  required: [
    'matchedPatientId',
    'patientName',
    'patientAge',
    'village',
    'visitType',
    'pregnancyStage',
    'bpSystolic',
    'bpDiastolic',
    'weightKg',
    'symptoms',
    'medicines',
    'nutritionNotes',
    'immunizationNotes',
    'observations',
    'followUpRequired',
    'followUpDays',
    'followUpReason',
    'structuredSummary',
    'patientConsentMentioned',
    'uncertainFields',
    'missingFields',
  ],
};

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const hasGemini = Boolean(getOptionalGeminiClient());
    res.json({
      ok: true,
      aiMode: hasGemini ? 'gemini' : 'deterministic-local',
      timestamp: new Date().toISOString(),
    });
  });

  // 1. Transcribe audio (optional) + extract structured visit data
  app.post('/api/voice/transcribe-extract', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType, transcriptOverride, language = 'mr', existingPatients = [] } = req.body ?? {};

      if (!ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Unsupported language selection. Choose en, hi, mr, or or.' });
        return;
      }

      if (audioBase64 !== undefined && (typeof audioBase64 !== 'string' || audioBase64.length > MAX_AUDIO_BASE64_LEN)) {
        res.status(400).json({ error: 'Audio payload exceeds maximum allowed size.' });
        return;
      }

      if (transcriptOverride !== undefined && (typeof transcriptOverride !== 'string' || transcriptOverride.length > MAX_TEXT_LEN)) {
        res.status(400).json({ error: 'Transcript text exceeds maximum allowed length.' });
        return;
      }

      const safePatients: Patient[] = Array.isArray(existingPatients)
        ? existingPatients.slice(0, 40)
        : [];

      const ai = getOptionalGeminiClient();
      const langLabel = LANGUAGE_NAMES[language] ?? 'English';
      let transcript = typeof transcriptOverride === 'string' ? transcriptOverride.trim() : '';

      // If no Gemini key is configured (e.g. clean docker compose clone), transparently use deterministic multilingual parser
      if (!ai) {
        if (!transcript) {
          res.status(400).json({
            error:
              'Cloud transcription requires GEMINI_API_KEY, or browser speech recognition in Chrome/Edge. Please use Chrome/Edge live dictation, the typed box, or a sample chip.',
          });
          return;
        }
        const extracted = extractVisitDeterministically(transcript, language as LanguageCode, safePatients);
        res.json({
          engine: 'deterministic-local',
          transcript,
          extracted,
        });
        return;
      }

      if (audioBase64 && audioBase64.length > 0) {
        const cleanMime = normalizeMimeType(mimeType);
        const transcribeResp = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              { inlineData: { mimeType: cleanMime, data: audioBase64 } },
              {
                text: `Transcribe this Indian ASHA health worker voice note verbatim. Spoken language is likely ${langLabel} or natural code-mixed Hindi/Marathi/Odia with English medical terms (BP, ANC, IFA, ORS). Preserve exact numbers and names.`,
              },
            ],
          },
        });
        const apiTranscript = (transcribeResp.text ?? '').trim();
        if (apiTranscript) transcript = apiTranscript;
      }

      if (!transcript) {
        res.status(400).json({ error: 'No speech or transcript text was detected. Please speak clearly or type a note.' });
        return;
      }

      const extractionPrompt = `Worker preferred language: ${langLabel}

Known synthetic patient register (match only when name clearly matches):
${JSON.stringify(
  safePatients.map((p) => ({
    id: p.id,
    fullName: p.fullName,
    village: p.village,
    age: p.age,
    pregnancyStage: p.pregnancyStage,
    lastBpSystolic: p.lastBpSystolic,
    lastBpDiastolic: p.lastBpDiastolic,
    lastVisitSummary: p.lastVisitSummary,
    lastVisitDate: p.lastVisitDate,
  })),
)}

ASHA worker spoken visit note:
"${transcript}"

Extract all structured fields without inventing missing data. Write clarification questions in ${langLabel}.`;

      const extractResp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: extractionPrompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are an administrative documentation assistant for Indian ASHA workers. Extract factual details spoken by the worker. Never invent patient history, never diagnose, never prescribe treatment. Put missing or uncertain fields in missingFields/uncertainFields.',
          responseMimeType: 'application/json',
          responseSchema: extractionResponseSchema,
        },
      });

      const extracted = JSON.parse((extractResp.text ?? '{}').trim());
      res.json({
        engine: 'gemini',
        transcript,
        extracted,
      });
    } catch (error) {
      console.error('Voice transcribe-extract error:', error);
      // Graceful fallback if upstream Gemini call fails while transcript text exists
      const { transcriptOverride, language = 'mr', existingPatients = [] } = req.body ?? {};
      if (typeof transcriptOverride === 'string' && transcriptOverride.trim()) {
        const extracted = extractVisitDeterministically(
          transcriptOverride.trim(),
          (ALLOWED_LANGUAGES.has(language) ? language : 'en') as LanguageCode,
          Array.isArray(existingPatients) ? existingPatients : [],
        );
        res.json({
          engine: 'deterministic-fallback',
          warning: error instanceof Error ? error.message : 'Cloud AI unavailable; parsed locally.',
          transcript: transcriptOverride.trim(),
          extracted,
        });
        return;
      }
      const message = error instanceof Error ? error.message : 'Failed to process voice note.';
      res.status(500).json({ error: message });
    }
  });

  // 2. Conversational voice-based correction
  app.post('/api/voice/correct', async (req: Request, res: Response) => {
    try {
      const { currentRecord, correctionText, audioBase64, mimeType, language = 'mr', existingPatients = [] } = req.body ?? {};

      if (!ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Unsupported language selection.' });
        return;
      }
      if (!currentRecord || typeof currentRecord !== 'object') {
        res.status(400).json({ error: 'Current visit record is required for correction.' });
        return;
      }

      const ai = getOptionalGeminiClient();
      const langLabel = LANGUAGE_NAMES[language] ?? 'English';
      let correctionTranscript = typeof correctionText === 'string' ? correctionText.trim() : '';

      if (!ai) {
        if (!correctionTranscript) {
          res.status(400).json({ error: 'Please speak (Chrome/Edge) or type the correction.' });
          return;
        }
        const localRes = applyDeterministicCorrection(
          currentRecord,
          correctionTranscript,
          language as LanguageCode,
          Array.isArray(existingPatients) ? existingPatients : [],
        );
        res.json({
          engine: 'deterministic-local',
          correctionTranscript,
          updatedRecord: localRes.updatedRecord,
          changesApplied: localRes.changesApplied,
        });
        return;
      }

      if (audioBase64 && typeof audioBase64 === 'string' && audioBase64.length > 0 && audioBase64.length <= MAX_AUDIO_BASE64_LEN) {
        const cleanMime = normalizeMimeType(mimeType);
        const transcribeResp = await ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: {
            parts: [
              { inlineData: { mimeType: cleanMime, data: audioBase64 } },
              { text: `Transcribe this short ASHA worker correction in ${langLabel} or English verbatim.` },
            ],
          },
        });
        const t = (transcribeResp.text ?? '').trim();
        if (t) correctionTranscript = t;
      }

      if (!correctionTranscript || correctionTranscript.length > MAX_TEXT_LEN) {
        res.status(400).json({ error: 'No correction speech or text was provided.' });
        return;
      }

      const correctionSchema = {
        type: Type.OBJECT,
        properties: {
          updatedRecord: extractionResponseSchema,
          changesApplied: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['updatedRecord', 'changesApplied'],
      };

      const resp = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Current extracted visit record:
${JSON.stringify(currentRecord)}

ASHA worker correction (${langLabel}):
"${correctionTranscript}"

Apply ONLY the requested corrections while keeping all other values intact.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Update the ASHA worker draft record accurately based on her spoken or typed correction. Never invent medical details.',
          responseMimeType: 'application/json',
          responseSchema: correctionSchema,
        },
      });

      const parsed = JSON.parse((resp.text ?? '{}').trim());
      res.json({
        engine: 'gemini',
        correctionTranscript,
        updatedRecord: parsed.updatedRecord,
        changesApplied: parsed.changesApplied ?? [],
      });
    } catch (error) {
      console.error('Voice correction error:', error);
      const { currentRecord, correctionText, language = 'mr', existingPatients = [] } = req.body ?? {};
      if (typeof correctionText === 'string' && correctionText.trim() && currentRecord) {
        const localRes = applyDeterministicCorrection(
          currentRecord,
          correctionText.trim(),
          (ALLOWED_LANGUAGES.has(language) ? language : 'en') as LanguageCode,
          Array.isArray(existingPatients) ? existingPatients : [],
        );
        res.json({
          engine: 'deterministic-fallback',
          correctionTranscript: correctionText.trim(),
          updatedRecord: localRes.updatedRecord,
          changesApplied: localRes.changesApplied,
        });
        return;
      }
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to apply correction.' });
    }
  });

  // 3. Multilingual Voice Readback (TTS)
  app.post('/api/voice/speak', async (req: Request, res: Response) => {
    try {
      const { text, language = 'mr' } = req.body ?? {};
      if (!ALLOWED_LANGUAGES.has(language)) {
        res.status(400).json({ error: 'Unsupported language.' });
        return;
      }
      if (typeof text !== 'string' || !text.trim() || text.length > 800) {
        res.status(400).json({ error: 'Text must be between 1 and 800 characters.' });
        return;
      }

      const ai = getOptionalGeminiClient();
      if (!ai) {
        res.json({ fallbackToBrowserTts: true });
        return;
      }

      const langLabel = LANGUAGE_NAMES[language] ?? 'English';
      const ttsResp = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: text.trim(),
                speechMetadata: { style: `Warm, calm community health companion speaking ${langLabel}` },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
        },
      });

      const audioBase64 = ttsResp.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!audioBase64) {
        res.json({ fallbackToBrowserTts: true });
        return;
      }

      res.json({ audioBase64, mimeType: 'audio/wav' });
    } catch {
      res.json({ fallbackToBrowserTts: true });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`BolASHA server running on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
