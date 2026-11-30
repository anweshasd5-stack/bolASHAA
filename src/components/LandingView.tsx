import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Mic,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import { LANGUAGES } from '../i18n/translations';
import type { LanguageCode, UserRole } from '../types';

interface LandingViewProps {
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  onEnterDemo: (role: UserRole) => void;
  onOpenVoiceDirect: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  language,
  onSelectLanguage,
  onEnterDemo,
  onOpenVoiceDirect,
}) => {
  return (
    <div className="min-h-screen bg-[#F8F7F2] text-[#101C2C]">
      {/* Clean 3-Zone Top Bar */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#101C2C] text-[#16B8A6] flex items-center justify-center font-display font-bold text-lg">
            B
          </div>
          <span className="font-display font-extrabold text-xl tracking-tight text-[#101C2C] whitespace-nowrap">
            BolASHA
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <a href="#how-it-works" className="hover:text-[#101C2C] transition-colors whitespace-nowrap">
            How It Works
          </a>
          <a href="#safety" className="hover:text-[#101C2C] transition-colors whitespace-nowrap">
            Privacy & Safety
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onEnterDemo('supervisor')}
            className="hidden sm:inline-flex min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#101C2C] hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            Supervisor View
          </button>
          <button
            type="button"
            onClick={() => onEnterDemo('asha')}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#101C2C] text-white text-sm font-semibold hover:bg-[#18283A] transition-colors whitespace-nowrap"
          >
            Open ASHA App
          </button>
        </div>
      </header>

      {/* Hero Split */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 space-y-16">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold tracking-wide text-[#0F766E]">
              Synthetic Demo Preloaded · No Sign-Up Required
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-[#101C2C] leading-[1.1] max-w-xl">
              Her Voice. Every Visit. Better Care.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              BolASHA is a multilingual voice-first field companion for India’s ASHA workers. Speak naturally in Marathi, Hindi, Odia, or English—BolASHA structures the visit, checks patient memory, flags warning signs for human review, and works offline.
            </p>

            {/* Instant Language Selector */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-500">
                Choose Worker Language
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-w-xl">
                {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => {
                  const l = LANGUAGES[code];
                  const active = language === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => onSelectLanguage(code)}
                      className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-[#101C2C] text-white border-[#101C2C]'
                          : 'bg-white text-[#101C2C] border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-sm font-bold">{l.nativeName}</div>
                      <div className={`text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                        {l.englishName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenVoiceDirect}
                className="min-h-[52px] px-6 py-3.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white font-bold text-base inline-flex items-center gap-2.5 transition-colors"
              >
                <Mic className="w-5 h-5" />
                <span>Try Voice Visit Demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onEnterDemo('asha')}
                className="min-h-[52px] px-5 py-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-[#101C2C] font-semibold text-base transition-colors"
              >
                ASHA Worker Dashboard
              </button>
              <button
                type="button"
                onClick={() => onEnterDemo('supervisor')}
                className="min-h-[52px] px-5 py-3.5 rounded-xl bg-[#18283A] hover:bg-[#101C2C] text-white font-semibold text-base transition-colors"
              >
                Supervisor Command Centre
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed max-w-xl">
              Chrome or Edge is recommended for live microphone dictation on HTTPS/localhost. Typed input and one-tap sample chips work on every browser without a microphone or API key.
            </p>
          </div>

          {/* Right: Live Product Illustration & Extraction Preview Card */}
          <div className="lg:col-span-6 bg-[#101C2C] text-white rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6 border border-[#18283A]">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              <div className="sm:col-span-5 overflow-hidden rounded-2xl border border-white/10 bg-[#18283A] aspect-video sm:aspect-square">
                <img
                  src="/src/assets/images/asha_field_companion_1795976571803.jpg"
                  alt="ASHA community health worker speaking into BolASHA mobile voice companion"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 space-y-3">
                <p className="text-xs font-medium text-[#16B8A6]">
                  Spoken Field Note · Marathi / Hinglish
                </p>
                <p className="text-sm sm:text-base text-slate-100 leading-relaxed bg-[#18283A] rounded-2xl p-4 border border-white/10">
                  “Rekha Jadhav, saatva mahina chal raha hai, BP 150 by 100, pairon mein sujan hai, iron ki goli di hai.”
                </p>
              </div>
            </div>

            <div className="bg-[#18283A] rounded-2xl p-5 border border-white/10 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <p className="text-xs text-[#7896B5]">Structured Visit Preview</p>
                  <p className="text-base font-bold text-white">Rekha Jadhav · Shirur Ward 2</p>
                </div>
                <span className="text-xs font-semibold text-[#F3B64B]">Needs Human Review</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <span className="block text-xs text-[#7896B5]">Pregnancy Stage</span>
                  <span className="font-semibold text-white">7th Month (28 wks)</span>
                </div>
                <div>
                  <span className="block text-xs text-[#7896B5]">Blood Pressure</span>
                  <span className="font-mono font-bold text-[#F3B64B] tabular-nums">150/100 mmHg</span>
                </div>
                <div>
                  <span className="block text-xs text-[#7896B5]">Medicine</span>
                  <span className="font-semibold text-white">Iron (IFA) tablets</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#101C2C] border border-[#D95B5B]/40 p-3 flex items-start gap-2.5 text-xs text-slate-200">
                <ShieldAlert className="w-4 h-4 text-[#F3B64B] shrink-0 mt-0.5" />
                <span>
                  Elevated BP (150/100) + foot swelling flagged for ANM / Supervisor review. Assists the worker — does not diagnose or prescribe.
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* How BolASHA Works */}
        <section id="how-it-works" className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2.5">
            <Mic className="w-6 h-6 text-[#0F766E]" />
            <h2 className="font-display text-lg font-bold text-[#101C2C]">1. Speak Naturally</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Record household visits in Marathi, Hindi, Odia, or English—including natural code-mixed terms like BP and IFA tablets.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2.5">
            <ClipboardCheck className="w-6 h-6 text-[#0F766E]" />
            <h2 className="font-display text-lg font-bold text-[#101C2C]">2. Clarify & Confirm</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              BolASHA highlights uncertain numbers or missing fields, compares with past confirmed visits, and never saves without worker confirmation.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2.5">
            <WifiOff className="w-6 h-6 text-[#0F766E]" />
            <h2 className="font-display text-lg font-bold text-[#101C2C]">3. Offline-First & Supervisor Ready</h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Confirmed records stay safely queued on the device when offline, then sync cleanly to the Supervisor Command Centre.
            </p>
          </div>
        </section>

        {/* Safety & Synthetic Data Notice */}
        <section
          id="safety"
          className="bg-[#DDF5ED]/60 border border-[#16B8A6]/30 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-[#0F766E] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#101C2C]">
                Synthetic Demo Data & Human-in-the-Loop Safety
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                All 8 patients (including Rekha Jadhav) and 15 historical visits in this environment are fictional synthetic records. Do not enter real patient information. Warning alerts assist frontline workers and never diagnose or prescribe treatment.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 text-xs font-semibold text-[#0F766E]">
            <CheckCircle2 className="w-4 h-4" />
            <span>8 Synthetic Patients Loaded</span>
          </div>
        </section>
      </main>
    </div>
  );
};
