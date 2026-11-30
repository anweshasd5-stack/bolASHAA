import React, { useState } from 'react';
import {
  Eye,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { LANGUAGES } from '../i18n/translations';
import type {
  AccessibilitySettings,
  LanguageCode,
  OfflineQueueItem,
  UserAccount,
  UserRole,
} from '../types';

interface ProfileSettingsViewProps {
  user: UserAccount;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onSwitchRole: (role: UserRole) => void;
  accessibility: AccessibilitySettings;
  onUpdateAccessibility: (next: AccessibilitySettings) => void;
  isOffline: boolean;
  onToggleOffline: (offline: boolean) => void;
  offlineQueue: OfflineQueueItem[];
  onSyncNow: () => void;
  onResetDemo: () => void;
}

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  user,
  language,
  onLanguageChange,
  onSwitchRole,
  accessibility,
  onUpdateAccessibility,
  isOffline,
  onToggleOffline,
  offlineQueue,
  onSyncNow,
  onResetDemo,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Worker Profile, Role Switcher & Offline Queue */}
      <section className="lg:col-span-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border border-slate-200 bg-[#DDF5ED] flex items-center justify-center shrink-0">
              {!imgError ? (
                <img
                  src="/src/assets/images/asha_worker_avatar_1795976573229.jpg"
                  alt="ASHA worker profile portrait"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <UserCheck className="w-7 h-7 text-[#0F766E]" />
              )}
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#101C2C]">{user.name}</h1>
              <p className="text-xs text-slate-600">
                {user.role === 'asha' ? 'ASHA Frontline Worker' : 'ANM / Block Supervisor'} · {user.assignedArea}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <span className="block text-xs font-semibold text-slate-600">Demo Role Switcher</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onSwitchRole('asha')}
                className={`min-h-[46px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                  user.role === 'asha'
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-[#F8F7F2] text-[#101C2C] border-slate-200 hover:bg-slate-100'
                }`}
              >
                ASHA Worker
              </button>
              <button
                type="button"
                onClick={() => onSwitchRole('supervisor')}
                className={`min-h-[46px] px-4 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                  user.role === 'supervisor'
                    ? 'bg-[#101C2C] text-white border-[#101C2C]'
                    : 'bg-[#F8F7F2] text-[#101C2C] border-slate-200 hover:bg-slate-100'
                }`}
              >
                Supervisor View
              </button>
            </div>
          </div>
        </div>

        {/* Offline Storage & Sync Queue */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[#101C2C]">
                Offline Storage & Synchronisation
              </h2>
              <p className="text-xs text-slate-500">
                Confirmed records saved offline persist in IndexedDB across refreshes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleOffline(!isOffline)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 shrink-0 ${
                isOffline
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-[#DDF5ED] border-[#16B8A6] text-[#0F766E]'
              }`}
            >
              {isOffline ? <WifiOff className="w-4 h-4" /> : <Wifi className="w-4 h-4" />}
              <span>{isOffline ? 'Simulated Offline' : 'Online'}</span>
            </button>
          </div>

          <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">Pending Sync Queue</div>
              <div className="font-mono text-xl font-extrabold text-[#101C2C] tabular-nums">
                {offlineQueue.length} {offlineQueue.length === 1 ? 'record' : 'records'}
              </div>
            </div>
            <button
              type="button"
              disabled={isOffline || offlineQueue.length === 0}
              onClick={onSyncNow}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-40"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Sync Queued Records</span>
            </button>
          </div>

          {offlineQueue.length > 0 && (
            <div className="divide-y divide-slate-100">
              {offlineQueue.map((item) => (
                <div key={item.localId} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-[#101C2C]">{item.visitPayload.patientName}</span>
                    <span className="text-slate-500"> · {item.visitPayload.visitDate}</span>
                  </div>
                  <span className="font-semibold text-[#B45309]">Waiting to sync</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Right: Language, Accessibility & Synthetic Data Reset */}
      <section className="lg:col-span-6 space-y-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <h2 className="font-display text-base font-bold text-[#101C2C]">
            Language & Accessibility Settings
          </h2>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-600">Preferred Language</span>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onLanguageChange(code)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-sm font-semibold ${
                    language === code
                      ? 'bg-[#101C2C] text-white border-[#101C2C]'
                      : 'bg-[#F8F7F2] text-[#101C2C] border-slate-200'
                  }`}
                >
                  {LANGUAGES[code].nativeName} ({LANGUAGES[code].englishName})
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <label className="flex items-center justify-between gap-3 min-h-[46px] cursor-pointer">
              <span className="flex items-center gap-2 text-sm font-medium text-[#101C2C]">
                <Eye className="w-4 h-4 text-[#0F766E]" />
                <span>Large Readable Text</span>
              </span>
              <input
                type="checkbox"
                checked={accessibility.largeText}
                onChange={(e) =>
                  onUpdateAccessibility({ ...accessibility, largeText: e.target.checked })
                }
                className="w-5 h-5 accent-[#0F766E]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 min-h-[46px] cursor-pointer">
              <span className="flex items-center gap-2 text-sm font-medium text-[#101C2C]">
                <Eye className="w-4 h-4 text-[#0F766E]" />
                <span>High-Contrast Daylight Mode</span>
              </span>
              <input
                type="checkbox"
                checked={accessibility.highContrast}
                onChange={(e) =>
                  onUpdateAccessibility({ ...accessibility, highContrast: e.target.checked })
                }
                className="w-5 h-5 accent-[#0F766E]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 min-h-[46px] cursor-pointer">
              <span className="flex items-center gap-2 text-sm font-medium text-[#101C2C]">
                <Volume2 className="w-4 h-4 text-[#0F766E]" />
                <span>Voice Readback Enabled</span>
              </span>
              <input
                type="checkbox"
                checked={accessibility.voiceReadback}
                onChange={(e) =>
                  onUpdateAccessibility({ ...accessibility, voiceReadback: e.target.checked })
                }
                className="w-5 h-5 accent-[#0F766E]"
              />
            </label>

            <div className="flex items-center justify-between gap-3 pt-1">
              <label htmlFor="daily-target" className="text-sm font-medium text-[#101C2C]">
                Daily Household Visit Target
              </label>
              <input
                id="daily-target"
                type="number"
                min={1}
                max={40}
                value={accessibility.dailyVisitTarget}
                onChange={(e) =>
                  onUpdateAccessibility({
                    ...accessibility,
                    dailyVisitTarget: Math.max(1, Number(e.target.value) || 10),
                  })
                }
                className="w-20 min-h-[40px] rounded-xl border border-slate-300 px-3 text-sm font-mono tabular-nums text-center"
              />
            </div>
          </div>
        </div>

        {/* Privacy & Reset Demo */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="font-display text-base font-bold text-[#101C2C]">
                Privacy, Consent & Synthetic Demo Policy
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                All patient names, phone numbers, and clinical histories in BolASHA are synthetic demo data. No records are saved without explicit worker confirmation and patient verbal consent. BolASHA assists community health workers and never replaces doctors or ANMs.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetDemo}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-sm font-bold text-[#101C2C] inline-flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Demo Data (Restore 8 Synthetic Patients)</span>
          </button>
        </div>
      </section>
    </div>
  );
};
