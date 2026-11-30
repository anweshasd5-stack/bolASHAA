# BolASHA — Her Voice. Every Visit. Better Care.

BolASHA is a multilingual, voice-first AI field companion designed for India's ASHA (Accredited Social Health Activist) community health workers.

## Quick Start (Docker — Zero Secret Keys Required)

Run the application with a single command from a clean clone:

```bash
docker compose up --build
```

Then open **http://localhost:8080** in **Google Chrome** or **Microsoft Edge**.

> **Browser & Voice Note:** Chrome or Edge on `http://localhost:8080` or HTTPS is recommended for live microphone dictation (`Web Speech API` + `MediaRecorder`). Firefox and Safari do not fully support Web Speech API dictation, so BolASHA provides a **typed fallback box** and **one-tap multilingual sample chips** that work on every browser without a microphone or API key.

## Optional Cloud AI Enhancement

- Without `GEMINI_API_KEY`, BolASHA runs using its built-in deterministic multilingual field parser (`Marathi`, `Hindi`, `Odia`, `English`, and natural Hinglish/code-switching).
- If `GEMINI_API_KEY` is provided in the server environment, BolASHA automatically uses Gemini (`gemini-3.5-transcribe`, `gemini-4-hydrogen`, and `gemini-3.8-flash-lite-tts`) for cloud audio transcription, extraction, voice corrections, and spoken readback.

## Key Demo Workflows (No Sign-Up Required)

1. **Preloaded Synthetic Data:** Opens immediately with 8 fictional patients (including **Rekha Jadhav**), 15 historical visits, 5 follow-ups, 3 warning-review alerts, and supply stock. Use **Reset Demo** anytime to restore the initial dataset.
2. **Multilingual Voice Visit:** Choose **Marathi**, **Hindi**, **Odia**, or **English**, tap the microphone or click the sample chip (`"Rekha Jadhav, saatva mahina chal raha hai, BP 150 by 100, pairon mein sujan hai, iron ki goli di hai."`), review clarifications, apply corrections, and confirm consent before saving.
3. **Patient Memory:** Ask `"Show me Rekha's previous visit"` or open **Patients → Rekha Jadhav** to compare dated confirmed visits.
4. **Human-Reviewed Safety Alerts:** Warning rules flag elevated BP or maternal warning signs for human review. BolASHA assists the worker and **does not diagnose or prescribe treatment**.
5. **Supervisor Command Centre:** Switch to **Supervisor View** to review flagged visits, add clinical notes, assign urgent follow-ups, inspect worker analytics, and configure warning thresholds.
6. **Offline-First Persistence:** Toggle **Offline Mode**, confirm a visit to save it to the IndexedDB queue (`Waiting to sync`), refresh the browser to verify persistence, and switch back online to sync.
