<div align="center">

# BolASHA

### *Her Voice. Every Visit. Better Care.*

**Multilingual, Voice-First & Offline-First AI Field Companion for India's ASHA Community Health Workers**

[![Languages](https://img.shields.io/badge/Languages-Marathi%20%7C%20Hindi%20%7C%20Odia%20%7C%20English-0F766E?style=for-the-badge)](src/i18n/translations.ts)
[![Docker](https://img.shields.io/badge/Docker-Zero%20API%20Keys%20Required-101C2C?style=for-the-badge)](docker-compose.yml)
[![Offline First](https://img.shields.io/badge/Offline%20Sync-IndexedDB%20Queue-16B8A6?style=for-the-badge)](src/lib/offlineQueue.ts)
[![Safety](https://img.shields.io/badge/Safety-Human%20Decision%20Support-F3B64B?style=for-the-badge)](src/lib/riskEngine.ts)

[Quick Start (Docker)](#-try-it-in-30-seconds-zero-keys-zero-sign-up) · [90-Second Judge Tour](#-90-second-judge-walkthrough) · [Why BolASHA](#-the-problem--our-solution) · [Architecture](#-system-architecture) · [Safety & Guardrails](#-clinical-safety--synthetic-data-notice) · [Launch Plan](#-phased-launch-plan)

</div>

---

## ⚡ Try It in 30 Seconds (Zero Keys, Zero Sign-Up)

```bash
docker compose up --build
```

Open **[http://localhost:8080](http://localhost:8080)** in **Google Chrome** or **Microsoft Edge** *(once the container is running and prints `BolASHA server running on http://0.0.0.0:3000`)*.

### Built for Frictionless Evaluation
- **No sign-up or API keys:** Opens directly into the working application with **8 synthetic patients**, **15 historical visits**, **5 follow-ups**, **3 review alerts**, and **4 supply items** preloaded.
- **Works with or without a microphone:** Use live voice dictation in Chrome/Edge, or test every workflow using the **typed fallback box** and **one-tap multilingual sample chips**.
- **Reset anytime:** Click **Reset Demo** in the top strip to restore the clean preloaded state in one click.
- **Browser & HTTPS note:** Use **Google Chrome** or **Microsoft Edge** on `http://localhost:8080` or **HTTPS** for live microphone dictation (Firefox and Safari do not support Web Speech API voice input).

| Resource | How to Access |
| :--- | :--- |
| **Local Docker App** | `http://localhost:8080` *(starts with `docker compose up --build`)* |
| **Live HTTPS Demo** | [Open Live App](https://ais-pre-5d3ab7w7vgdqcpiqe6lsbh-765005639310.asia-southeast1.run.app) *(HTTPS enables Chrome/Edge microphone input)* |

---

## 🩺 The Problem & Our Solution

India's **10+ lakh ASHA workers** are the backbone of rural maternal and newborn care—yet they still spend hours every week maintaining manual paper registers and navigating rigid, English-heavy typing forms in areas with unreliable connectivity.

| Field Reality Today | How **BolASHA** Solves It |
| :--- | :--- |
| Rigid English-only forms force slow manual typing | **4-Language Voice + Hinglish** (`Marathi`, `Hindi`, `Odia`, `English`) converts natural spoken notes into structured records |
| Misheard numbers or missing vitals require re-typing | **3-Step Review + Quick-Fix Chips** + conversational voice corrections update fields in one tap |
| Paper registers hide past visit trends on the doorstep | **Patient Memory + Longitudinal BP Chart** compares today's vitals against confirmed prior visits |
| Spotty rural signal causes lost entries or double entry | **Offline-First IndexedDB Queue** stores confirmed records locally (`Waiting to sync`) and auto-syncs online |
| Supervisors lack real-time triage across wards | **Supervisor Command Centre** surfaces human-review flags, threshold controls, audit logs, and **CSV exports** |

---

## 🎯 90-Second Judge Walkthrough

Click **Demo Tour** in the top bar for one-click shortcuts through the entire product loop:

1. **Multilingual Voice Capture (No Mic Needed)**
   - Go to **Voice** → choose **Marathi** (or **Hindi**, **Odia**, **English**).
   - Tap the sample chip:
     > `"Rekha Jadhav, saatva mahina chal raha hai, BP 150 by 100, pairon mein sujan hai, iron ki goli di hai."`
   - Inspect the **3-step Capture → Clarify & Correct → Confirm & Save** flow, conversational confirmation bubble, and **Quick-Fix chips** for any missing BP, ward, or weight.
   - Try a spoken or typed correction (e.g., `"BP was 146 over 94"`), check **patient verbal consent** + **accuracy review**, and confirm save.
2. **Patient Memory & Longitudinal BP SVG Chart**
   - Tap `"Show me Rekha's previous visit"` on the **Voice** tab—or open **Patients → Rekha Jadhav**—to inspect her dated **Blood Pressure SVG progression chart** (with 140 mmHg systolic threshold) and click **Export CSV**.
3. **Offline-First Queue & Auto-Sync**
   - Toggle **Online → Offline** in the top bar, confirm a visit to store it locally (`Waiting to sync`), **refresh the page** to verify IndexedDB persistence, then toggle **Offline → Online** to watch it sync automatically.
4. **Supervisor Command Centre**
   - Click **Supervisor View** in the top bar to inspect cluster KPIs, 7-day visit trends, triage Rekha's human-review flag (**Review & Clear** or **Escalate to PHC**), adjust BP warning thresholds, and download **Export Field Report (CSV)**.

---

## 🏗 System Architecture

BolASHA uses a **dual-engine resilience model** so frontline workflows never break—whether running with cloud Gemini AI, running in a zero-key Docker container, or operating completely offline in rural wards.

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Frontend: React 19 · TypeScript · Tailwind CSS (Vite)                │
│  ├─ Live Voice: Web Speech API + MediaRecorder (Chrome/Edge)         │
│  ├─ No-Mic Fallback: Typed Box + Multilingual Sample & Quick-Fix Chips│
│  ├─ Offline Persistence: IndexedDB Sync Queue (offlineQueue.ts)      │
│  └─ Clinical Visualization: Longitudinal BP SVG Chart                │
└─────────────────────────────────┬────────────────────────────────────┘
                                  │ /api/voice/* (Express)
┌─────────────────────────────────▼────────────────────────────────────┐
│ Backend: Node.js 22 + Express (server.ts · Container Port 3000→8080) │
│  ├─ If GEMINI_API_KEY set: Gemini 3.5 Transcribe, Gemini 4 Hydrogen, │
│  │                         Gemini 3.8 Flash Lite TTS                 │
│  └─ Default Zero-Key / Fallback: Deterministic Multilingual Parser   │
│                                  (localExtractor.ts · riskEngine.ts) │
└──────────────────────────────────────────────────────────────────────┘
```

### Key Dependencies & Runtime Modes
- **Zero-Key Docker Mode (Default):** Runs locally via `docker compose up --build` on `http://localhost:8080` using the built-in deterministic multilingual parser (`Marathi`, `Hindi`, `Odia`, `English`, and Hinglish code-switching).
- **Optional Cloud AI Mode:** Providing `GEMINI_API_KEY` at runtime enables server-side Gemini audio transcription, structured extraction, conversational correction, and TTS readback (`GEMINI_API_KEY=your_key docker compose up`).
- **Cloud Sync Blueprint:** Includes validated role-scoped Firebase Firestore rules (`firestore.rules` + `firebase-blueprint.json`) requiring verified identity, explicit consent locks, and supervisor-only alert reviews.

---

## 🛡 Clinical Safety & Synthetic Data Notice

> **Important Evaluation Boundaries**
> - **100% Synthetic Demo Data:** All 8 patients (including Rekha Jadhav), 15 visits, 5 follow-ups, and stock records are fictional. **Do not enter real patient data.**
> - **Human Decision Support Only:** Configurable warning rules (such as elevated BP or maternal swelling) assist ASHA workers by flagging records for ANM / PHC human review. **BolASHA does not diagnose conditions or prescribe treatment.**
> - **Double Confirmation Lock:** AI extractions remain editable drafts until both **patient verbal consent** and **worker accuracy confirmation** are explicitly checked.

---

## 🚀 Phased Launch Plan

| Phase | Timeline | Scope & Milestones |
| :--- | :--- | :--- |
| **Phase 1: PHC Co-Design Sandbox** | Weeks 1–4 | Field usability validation with 15 ASHA workers & 2 ANMs in 1 rural block; dialect tuning and visit-time benchmarking vs. paper registers |
| **Phase 2: Shadow-Mode Pilot** | Months 2–3 | 50+ worker shadow-mode pilot; Medical Officer sign-off on BP, maternal & newborn warning thresholds; multi-day offline sync stress tests |
| **Phase 3: District & RCH Scale** | Months 4–6 | Authenticated cloud rollout mapped to state RCH / ABDM registries, block-level supervisor training, and additional regional languages |

---

## 📁 Repository Structure

```text
├── Dockerfile                 # Single-container Node 22 build (builds Vite + runs Express)
├── docker-compose.yml         # Exposes http://localhost:8080 with zero required env vars
├── server.ts                  # Express API (/api/health, /api/voice/*) + static SPA serving
├── firestore.rules            # Role-scoped Firestore security rules blueprint
├── firebase-blueprint.json    # Entity schemas for patients, visits, follow-ups, alert rules
├── src/
│   ├── App.tsx                # Role switcher, offline sync loop & Demo Tour
│   ├── components/
│   │   ├── LandingView.tsx         # Language-first onboarding & live extraction preview
│   │   ├── WorkerHomeView.tsx      # Daily SVG visit ring & Next Priority Household card
│   │   ├── VoiceAssistantView.tsx  # 3-step voice/chip capture, Quick-Fix chips & consent lock
│   │   ├── PatientsView.tsx        # Patient Memory, BP Trend SVG chart & CSV export
│   │   ├── FollowUpsHubView.tsx    # Due/overdue follow-up tracker & voice supply stock log
│   │   └── SupervisorDashboard.tsx # Command Centre analytics, alert triage & CSV reporting
│   ├── i18n/translations.ts   # Marathi, Hindi, Odia, and English UI copy & sample chips
│   └── lib/                   # Multilingual parser, risk engine, IndexedDB queue & demo seed
└── README.md
```

---

<div align="center">

**Built for India's Frontline Health Workers · Her Voice. Every Visit. Better Care.**

</div>
