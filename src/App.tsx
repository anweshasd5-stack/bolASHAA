import React, { useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Compass,
  Home,
  Mic,
  RefreshCw,
  RotateCcw,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FollowUpsHubView } from './components/FollowUpsHubView';
import { LandingView } from './components/LandingView';
import { PatientsView } from './components/PatientsView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { SupervisorDashboard } from './components/SupervisorDashboard';
import { VoiceAssistantView } from './components/VoiceAssistantView';
import { WorkerHomeView } from './components/WorkerHomeView';
import { UI_COPY } from './i18n/translations';
import { DEMO_USERS } from './lib/demoSeedData';
import {
  loadWorkspaceState,
  resetWorkspaceState,
  saveWorkspaceState,
  type BolashaWorkspaceState,
} from './lib/demoStore';
import {
  clearOfflineQueue,
  enqueueOfflineVisit,
  listOfflineVisits,
  removeOfflineVisit,
} from './lib/offlineQueue';
import type {
  AccessibilitySettings,
  LanguageCode,
  OfflineQueueItem,
  Patient,
  ReviewStatus,
  UserRole,
  VisitRecord,
  WorkerTab,
} from './types';

export default function App() {
  const [showLanding, setShowLanding] = useState(true);
  const [role, setRole] = useState<UserRole>('asha');
  const [workerTab, setWorkerTab] = useState<WorkerTab>('home');
  const [language, setLanguage] = useState<LanguageCode>('mr');

  const [workspace, setWorkspace] = useState<BolashaWorkspaceState>(() => loadWorkspaceState());
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [preselectedPatient, setPreselectedPatient] = useState<Patient | null>(null);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showDemoGuide, setShowDemoGuide] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isOffline = simulatedOffline || browserOffline;
  const activeUser = {
    ...DEMO_USERS[role],
    preferredLanguage: language,
  };
  const copy = UI_COPY[language];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 4500);
  };

  // Load IndexedDB offline queue on mount & listen to network changes
  useEffect(() => {
    listOfflineVisits()
      .then((items) => setOfflineQueue(items))
      .catch(() => {});

    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Persist workspace state whenever it updates
  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  const applyQueuedItemsToState = (items: OfflineQueueItem[]) => {
    setWorkspace((prev) => {
      const nextPatients = [...prev.patients];
      const nextVisits = [...prev.visits];
      const nextFollowUps = [...prev.followUps];
      const nextAudit = [...prev.auditEvents];
      const nextNotifs = [...prev.notifications];

      for (const item of items) {
        const pIdx = nextPatients.findIndex((p) => p.id === item.patientPayload.id);
        const cleanPatient: Patient = {
          id: item.patientPayload.id,
          demoCode: item.patientPayload.demoCode,
          workerId: item.patientPayload.workerId,
          workerName: item.patientPayload.workerName,
          fullName: item.patientPayload.fullName,
          age: item.patientPayload.age,
          village: item.patientPayload.village,
          phone: item.patientPayload.phone,
          category: item.patientPayload.category,
          pregnancyStatus: item.patientPayload.pregnancyStatus,
          pregnancyStage: item.patientPayload.pregnancyStage,
          lastBpSystolic: item.patientPayload.lastBpSystolic,
          lastBpDiastolic: item.patientPayload.lastBpDiastolic,
          lastWeightKg: item.patientPayload.lastWeightKg,
          lastVisitSummary: item.patientPayload.lastVisitSummary,
          lastVisitDate: item.patientPayload.lastVisitDate,
          nextFollowUpDate: item.patientPayload.nextFollowUpDate,
          attentionStatus: item.patientPayload.attentionStatus,
          consentObtained: item.patientPayload.consentObtained,
        };
        if (pIdx >= 0) nextPatients[pIdx] = cleanPatient;
        else nextPatients.unshift(cleanPatient);

        const syncedVisit: VisitRecord = {
          ...item.visitPayload,
          syncStatus: 'synced',
        };
        const vIdx = nextVisits.findIndex((v) => v.id === syncedVisit.id);
        if (vIdx >= 0) nextVisits[vIdx] = syncedVisit;
        else nextVisits.unshift(syncedVisit);

        if (item.followUpPayload) {
          const fIdx = nextFollowUps.findIndex((f) => f.id === item.followUpPayload?.id);
          if (fIdx < 0) nextFollowUps.unshift(item.followUpPayload);
        }

        nextAudit.unshift({
          id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          actor: item.visitPayload.workerName,
          action: 'Synchronised offline visit',
          target: `${item.visitPayload.patientName} (${item.visitPayload.patientDemoCode})`,
          timestampIso: new Date().toISOString(),
        });
      }

      nextNotifs.unshift({
        id: `notif_sync_${Date.now()}`,
        title: `Synced ${items.length} queued offline visit(s)`,
        body: 'Supervisor Command Centre now reflects the newly synced records.',
        category: 'sync',
        createdAtIso: new Date().toISOString(),
        read: false,
      });

      return {
        ...prev,
        patients: nextPatients,
        visits: nextVisits,
        followUps: nextFollowUps,
        auditEvents: nextAudit,
        notifications: nextNotifs,
      };
    });
  };

  const handleSyncNow = async () => {
    if (isOffline || offlineQueue.length === 0) return;
    const currentQueue = await listOfflineVisits();
    if (currentQueue.length === 0) return;

    applyQueuedItemsToState(currentQueue);
    for (const item of currentQueue) {
      await removeOfflineVisit(item.localId);
    }
    setOfflineQueue([]);
    showToast(`Synced ${currentQueue.length} offline record(s) to Supervisor view.`);
  };

  // Auto-sync when connectivity returns
  useEffect(() => {
    if (!isOffline && offlineQueue.length > 0) {
      handleSyncNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOffline]);

  const handleConfirmSaveVisit = async (item: OfflineQueueItem) => {
    if (isOffline) {
      await enqueueOfflineVisit(item);
      const updatedQueue = await listOfflineVisits();
      setOfflineQueue(updatedQueue);

      setWorkspace((prev) => {
        const nextPatients = [...prev.patients];
        const pIdx = nextPatients.findIndex((p) => p.id === item.patientPayload.id);
        const cleanPatient: Patient = {
          id: item.patientPayload.id,
          demoCode: item.patientPayload.demoCode,
          workerId: item.patientPayload.workerId,
          workerName: item.patientPayload.workerName,
          fullName: item.patientPayload.fullName,
          age: item.patientPayload.age,
          village: item.patientPayload.village,
          phone: item.patientPayload.phone,
          category: item.patientPayload.category,
          pregnancyStatus: item.patientPayload.pregnancyStatus,
          pregnancyStage: item.patientPayload.pregnancyStage,
          lastBpSystolic: item.patientPayload.lastBpSystolic,
          lastBpDiastolic: item.patientPayload.lastBpDiastolic,
          lastWeightKg: item.patientPayload.lastWeightKg,
          lastVisitSummary: item.patientPayload.lastVisitSummary,
          lastVisitDate: item.patientPayload.lastVisitDate,
          nextFollowUpDate: item.patientPayload.nextFollowUpDate,
          attentionStatus: item.patientPayload.attentionStatus,
          consentObtained: item.patientPayload.consentObtained,
        };
        if (pIdx >= 0) nextPatients[pIdx] = cleanPatient;
        else nextPatients.unshift(cleanPatient);

        const nextVisits = [
          { ...item.visitPayload, syncStatus: 'waiting_to_sync' as const },
          ...prev.visits,
        ];
        const nextFollowUps = item.followUpPayload
          ? [item.followUpPayload, ...prev.followUps]
          : prev.followUps;

        return {
          ...prev,
          patients: nextPatients,
          visits: nextVisits,
          followUps: nextFollowUps,
          notifications: [
            {
              id: `notif_${Date.now()}`,
              title: `Saved locally: ${item.visitPayload.patientName}`,
              body: 'Record stored in IndexedDB offline queue. Waiting to sync.',
              category: 'sync',
              createdAtIso: new Date().toISOString(),
              read: false,
            },
            ...prev.notifications,
          ],
        };
      });
      showToast(`Confirmed & saved locally for ${item.visitPayload.patientName} (Waiting to sync).`);
      setPreselectedPatient(null);
      setWorkerTab('home');
      return;
    }

    // Online save
    setWorkspace((prev) => {
      const nextPatients = [...prev.patients];
      const pIdx = nextPatients.findIndex((p) => p.id === item.patientPayload.id);
      const cleanPatient: Patient = {
        id: item.patientPayload.id,
        demoCode: item.patientPayload.demoCode,
        workerId: item.patientPayload.workerId,
        workerName: item.patientPayload.workerName,
        fullName: item.patientPayload.fullName,
        age: item.patientPayload.age,
        village: item.patientPayload.village,
        phone: item.patientPayload.phone,
        category: item.patientPayload.category,
        pregnancyStatus: item.patientPayload.pregnancyStatus,
        pregnancyStage: item.patientPayload.pregnancyStage,
        lastBpSystolic: item.patientPayload.lastBpSystolic,
        lastBpDiastolic: item.patientPayload.lastBpDiastolic,
        lastWeightKg: item.patientPayload.lastWeightKg,
        lastVisitSummary: item.patientPayload.lastVisitSummary,
        lastVisitDate: item.patientPayload.lastVisitDate,
        nextFollowUpDate: item.patientPayload.nextFollowUpDate,
        attentionStatus: item.patientPayload.attentionStatus,
        consentObtained: item.patientPayload.consentObtained,
      };
      if (pIdx >= 0) nextPatients[pIdx] = cleanPatient;
      else nextPatients.unshift(cleanPatient);

      const nextNotifications = [...prev.notifications];
      if (item.visitPayload.riskLevel !== 'routine') {
        nextNotifications.unshift({
          id: `notif_${Date.now()}`,
          title: `Human review flag: ${item.visitPayload.patientName}`,
          body: item.visitPayload.riskFlags[0] || 'Warning rule triggered for supervisor review.',
          category: 'alert',
          createdAtIso: new Date().toISOString(),
          read: false,
        });
      }

      return {
        ...prev,
        patients: nextPatients,
        visits: [{ ...item.visitPayload, syncStatus: 'synced' }, ...prev.visits],
        followUps: item.followUpPayload ? [item.followUpPayload, ...prev.followUps] : prev.followUps,
        notifications: nextNotifications,
        auditEvents: [
          {
            id: `aud_${Date.now()}`,
            actor: item.visitPayload.workerName,
            action: 'Confirmed & saved visit',
            target: `${item.visitPayload.patientName} (${item.visitPayload.patientDemoCode})`,
            timestampIso: new Date().toISOString(),
          },
          ...prev.auditEvents,
        ],
      };
    });

    showToast(`Confirmed & saved visit for ${item.visitPayload.patientName}.`);
    setPreselectedPatient(null);
    setWorkerTab('home');
  };

  const handleCompleteFollowUp = (id: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setWorkspace((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) =>
        f.id === id ? { ...f, status: 'completed', completedAt: today } : f,
      ),
      auditEvents: [
        {
          id: `aud_${Date.now()}`,
          actor: activeUser.name,
          action: 'Completed follow-up',
          target: prev.followUps.find((f) => f.id === id)?.patientName ?? id,
          timestampIso: new Date().toISOString(),
        },
        ...prev.auditEvents,
      ],
    }));
    showToast('Follow-up marked as completed.');
  };

  const handleRescheduleFollowUp = (id: string, newDueDate: string) => {
    setWorkspace((prev) => ({
      ...prev,
      followUps: prev.followUps.map((f) => (f.id === id ? { ...f, dueDate: newDueDate } : f)),
    }));
    showToast(`Follow-up rescheduled to ${newDueDate}.`);
  };

  const handleCreateFollowUp = (payload: {
    patientId: string;
    dueDate: string;
    priority: 'routine' | 'priority' | 'urgent';
    reason: string;
  }) => {
    const patient = workspace.patients.find((p) => p.id === payload.patientId);
    if (!patient) return;
    setWorkspace((prev) => ({
      ...prev,
      followUps: [
        {
          id: `fup_${Date.now()}`,
          patientId: patient.id,
          patientName: patient.fullName,
          visitId: '',
          workerId: activeUser.id,
          workerName: activeUser.name,
          village: patient.village,
          reason: payload.reason,
          dueDate: payload.dueDate,
          priority: payload.priority,
          status: 'pending',
          completedAt: '',
        },
        ...prev.followUps,
      ],
    }));
    showToast(`Follow-up scheduled for ${patient.fullName}.`);
  };

  const handleApplyInventoryDelta = (itemId: string, delta: number, note: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setWorkspace((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item) =>
        item.id === itemId
          ? {
              ...item,
              availableQty: Math.max(0, item.availableQty + delta),
              lastUpdatedIso: today,
              history: [{ date: today, delta, note }, ...item.history],
            }
          : item,
      ),
    }));
    showToast('Supply stock updated after confirmation.');
  };

  const handleReviewVisit = (visitId: string, status: ReviewStatus, notes: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setWorkspace((prev) => {
      const target = prev.visits.find((v) => v.id === visitId);
      return {
        ...prev,
        visits: prev.visits.map((v) =>
          v.id === visitId
            ? {
                ...v,
                reviewStatus: status,
                reviewedBy: DEMO_USERS.supervisor.name,
                reviewNotes: notes,
                reviewedAt: today,
              }
            : v,
        ),
        auditEvents: [
          {
            id: `aud_${Date.now()}`,
            actor: DEMO_USERS.supervisor.name,
            action: `Marked visit ${status}`,
            target: target ? `${target.patientName} (${target.patientDemoCode})` : visitId,
            timestampIso: new Date().toISOString(),
          },
          ...prev.auditEvents,
        ],
      };
    });
    showToast(`Visit marked as ${status.replace('_', ' ')}.`);
  };

  const handleAssignSupervisorFollowUp = (visit: VisitRecord) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dueIso = tomorrow.toISOString().slice(0, 10);
    setWorkspace((prev) => ({
      ...prev,
      followUps: [
        {
          id: `fup_sup_${Date.now()}`,
          patientId: visit.patientId,
          patientName: visit.patientName,
          visitId: visit.id,
          workerId: visit.workerId,
          workerName: visit.workerName,
          village: visit.village,
          reason: `Supervisor assigned urgent check: ${visit.riskFlags[0] || visit.structuredSummary}`,
          dueDate: dueIso,
          priority: 'urgent',
          status: 'pending',
          completedAt: '',
        },
        ...prev.followUps,
      ],
    }));
    showToast(`Urgent follow-up assigned to ${visit.workerName} for ${visit.patientName}.`);
  };

  const handleToggleRule = (ruleId: string) => {
    setWorkspace((prev) => ({
      ...prev,
      alertRules: prev.alertRules.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
    }));
  };

  const handleUpdateBpThreshold = (ruleId: string, sys: number, dia: number) => {
    setWorkspace((prev) => ({
      ...prev,
      alertRules: prev.alertRules.map((r) =>
        r.id === ruleId ? { ...r, bpSystolicThreshold: sys, bpDiastolicThreshold: dia } : r,
      ),
    }));
  };

  const handleUpdateAccessibility = (next: AccessibilitySettings) => {
    setWorkspace((prev) => ({ ...prev, accessibility: next }));
  };

  const handleResetDemo = async () => {
    await clearOfflineQueue();
    setOfflineQueue([]);
    setSimulatedOffline(false);
    setWorkspace(resetWorkspaceState());
    setPreselectedPatient(null);
    showToast('Demo restored: 8 synthetic patients, 15 visits, and 5 follow-ups ready.');
  };

  const unreadNotifs = workspace.notifications.filter((n) => !n.read).length;

  const accessibilityClasses = [
    workspace.accessibility.largeText ? 'text-[17px]' : '',
    workspace.accessibility.highContrast ? 'contrast-125' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (showLanding) {
    return (
      <ErrorBoundary>
        <div className={accessibilityClasses}>
          <LandingView
            language={language}
            onSelectLanguage={setLanguage}
            onEnterDemo={(chosenRole) => {
              setRole(chosenRole);
              setShowLanding(false);
            }}
            onOpenVoiceDirect={() => {
              setRole('asha');
              setWorkerTab('voice');
              setShowLanding(false);
            }}
          />
        </div>
      </ErrorBoundary>
    );
  }

  if (role === 'supervisor') {
    return (
      <ErrorBoundary>
        <div className={accessibilityClasses}>
          <SupervisorDashboard
            visits={workspace.visits}
            followUps={workspace.followUps}
            alertRules={workspace.alertRules}
            auditEvents={workspace.auditEvents}
            pendingSyncCount={offlineQueue.length}
            onReviewVisit={handleReviewVisit}
            onAssignFollowUp={handleAssignSupervisorFollowUp}
            onToggleRule={handleToggleRule}
            onUpdateBpThreshold={handleUpdateBpThreshold}
            onSwitchToWorker={() => {
              setRole('asha');
              setWorkerTab('home');
            }}
            onResetDemo={handleResetDemo}
          />
          {toast && (
            <div className="fixed bottom-5 right-5 z-50 bg-[#16B8A6] text-[#101C2C] font-bold px-4 py-3 rounded-xl shadow-lg text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toast}</span>
            </div>
          )}
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className={`min-h-screen bg-[#F8F7F2] text-[#101C2C] pb-24 lg:pb-10 ${accessibilityClasses}`}>
        {/* 3-Zone Top App Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 h-14">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-2 sm:gap-4">
            {/* Zone 1: Brand */}
            <button
              type="button"
              onClick={() => setShowLanding(true)}
              className="flex items-center gap-2 shrink-0 text-left"
            >
              <div className="w-8 h-8 rounded-lg bg-[#101C2C] text-[#16B8A6] flex items-center justify-center font-display font-extrabold">
                B
              </div>
              <span className="font-display font-extrabold text-base sm:text-lg text-[#101C2C] whitespace-nowrap">
                BolASHA
              </span>
            </button>

            {/* Zone 2: Desktop Single-Line Nav (lg+ prevents clipping at 768px split-screen) */}
            <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-semibold">
              {[
                { id: 'home', label: copy.tabHome },
                { id: 'patients', label: copy.tabPatients },
                { id: 'voice', label: copy.tabVoice },
                { id: 'followups', label: copy.tabFollowups },
                { id: 'profile', label: copy.tabProfile },
              ].map((t) => {
                const active = workerTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setWorkerTab(t.id as WorkerTab)}
                    className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-[#0F766E] text-[#0F766E]'
                        : 'border-transparent text-slate-600 hover:text-[#101C2C]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Quick Status / Demo Tour / Role Switch / Notifications */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowDemoGuide((v) => !v)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  showDemoGuide
                    ? 'bg-[#101C2C] border-[#101C2C] text-white'
                    : 'bg-[#F8F7F2] border-slate-200 text-[#101C2C] hover:bg-slate-100'
                }`}
              >
                <Compass className="w-3.5 h-3.5 text-[#0F766E]" />
                <span className="hidden sm:inline">Demo Tour</span>
              </button>

              <button
                type="button"
                onClick={() => setSimulatedOffline((v) => !v)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                  isOffline
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-[#DDF5ED]/70 border-[#16B8A6]/40 text-[#0F766E]'
                }`}
              >
                {isOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">
                  {isOffline ? copy.offlineLabel : copy.onlineLabel}
                </span>
                {offlineQueue.length > 0 && (
                  <span className="font-mono tabular-nums">({offlineQueue.length})</span>
                )}
              </button>

              {offlineQueue.length > 0 && !isOffline && (
                <button
                  type="button"
                  onClick={handleSyncNow}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{copy.syncNow}</span>
                </button>
              )}

              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setShowNotifs((v) => !v)}
                className="relative min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifs > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#D95B5B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setRole('supervisor')}
                className="min-h-[36px] px-2.5 sm:px-3 py-1 rounded-lg bg-[#101C2C] text-white text-xs font-semibold hover:bg-[#18283A] whitespace-nowrap"
              >
                <span className="hidden md:inline">Supervisor View</span>
                <span className="md:hidden">Supervisor</span>
              </button>
            </div>
          </div>
        </header>

        {/* Notifications Popover */}
        {showNotifs && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
            <div className="absolute right-4 sm:right-6 lg:right-8 top-2 z-40 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-display font-bold text-sm text-[#101C2C]">
                  Notifications ({unreadNotifs} unread)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setWorkspace((prev) => ({
                        ...prev,
                        notifications: prev.notifications.map((n) => ({ ...n, read: true })),
                      }))
                    }
                    className="text-xs font-semibold text-[#0F766E] hover:underline"
                  >
                    Mark all read
                  </button>
                  <button
                    type="button"
                    aria-label="Close notifications"
                    onClick={() => setShowNotifs(false)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {workspace.notifications.slice(0, 8).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() =>
                      setWorkspace((prev) => ({
                        ...prev,
                        notifications: prev.notifications.map((x) =>
                          x.id === n.id ? { ...x, read: true } : x,
                        ),
                      }))
                    }
                    className={`w-full text-left py-2.5 space-y-0.5 ${
                      n.read ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="text-xs font-bold text-[#101C2C]">{n.title}</div>
                    <div className="text-xs text-slate-600">{n.body}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Synthetic Data & Reset Strip */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              Synthetic Demo Mode · 8 fictional patients preloaded · Do not enter real patient information.
            </span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShowDemoGuide((v) => !v)}
                className="inline-flex items-center gap-1 font-semibold text-[#101C2C] hover:text-[#0F766E]"
              >
                <Compass className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>{showDemoGuide ? 'Hide 90s Demo Tour' : '90s Judge Tour'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E] hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Demo</span>
              </button>
            </div>
          </div>

          {/* Collapsible Guided 90-Second Judge Tour */}
          {showDemoGuide && (
            <section className="mb-6 rounded-2xl bg-[#101C2C] text-white p-4 sm:p-5 space-y-3 border border-slate-800">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm sm:text-base font-bold text-white">
                    Guided 90-Second Judge Walkthrough (No Mic or API Keys Needed)
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Jump straight to any core capability in the interactive demo.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close demo guide"
                  onClick={() => setShowDemoGuide(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#18283A] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const rekha = workspace.patients.find((p) =>
                      p.fullName.toLowerCase().includes('rekha'),
                    );
                    setPreselectedPatient(rekha ?? null);
                    setWorkerTab('voice');
                  }}
                  className="text-left rounded-xl bg-[#18283A] hover:bg-slate-700 border border-white/10 p-3 space-y-1 transition-colors"
                >
                  <div className="text-xs font-bold text-[#16B8A6]">1. Voice & Sample Chips</div>
                  <div className="text-xs text-slate-200">
                    Tap a Marathi/Hinglish chip for Rekha Jadhav (BP 150/100) + try Quick-Fix chips.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkerTab('patients')}
                  className="text-left rounded-xl bg-[#18283A] hover:bg-slate-700 border border-white/10 p-3 space-y-1 transition-colors"
                >
                  <div className="text-xs font-bold text-[#16B8A6]">2. Patient Memory & BP Chart</div>
                  <div className="text-xs text-slate-200">
                    Inspect Rekha’s longitudinal BP SVG trend & export patient handoff CSV.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSimulatedOffline((prev) => !prev);
                    setWorkerTab('voice');
                  }}
                  className="text-left rounded-xl bg-[#18283A] hover:bg-slate-700 border border-white/10 p-3 space-y-1 transition-colors"
                >
                  <div className="text-xs font-bold text-[#F3B64B]">
                    3. {isOffline ? 'Reconnect & Auto-Sync' : 'Test Offline Queue'}
                  </div>
                  <div className="text-xs text-slate-200">
                    {isOffline
                      ? 'Go back online to watch queued IndexedDB visits auto-sync.'
                      : 'Toggle Offline mode, save a visit locally, then reconnect to sync.'}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setRole('supervisor')}
                  className="text-left rounded-xl bg-[#18283A] hover:bg-slate-700 border border-white/10 p-3 space-y-1 transition-colors"
                >
                  <div className="text-xs font-bold text-[#16B8A6]">4. Supervisor Command Centre</div>
                  <div className="text-xs text-slate-200">
                    Review human-flagged alerts, tune BP rules, and export PHC CSV reports.
                  </div>
                </button>
              </div>
            </section>
          )}

          {workerTab === 'home' && (
            <WorkerHomeView
              worker={activeUser}
              language={language}
              patients={workspace.patients}
              visits={workspace.visits}
              followUps={workspace.followUps}
              dailyTarget={workspace.accessibility.dailyVisitTarget}
              isOffline={isOffline}
              pendingSyncCount={offlineQueue.length}
              onStartVoiceVisit={(patient) => {
                setPreselectedPatient(patient ?? null);
                setWorkerTab('voice');
              }}
              onOpenPatients={() => setWorkerTab('patients')}
              onOpenFollowUps={() => setWorkerTab('followups')}
              onSyncNow={handleSyncNow}
            />
          )}

          {workerTab === 'patients' && (
            <PatientsView
              patients={workspace.patients}
              visits={workspace.visits}
              followUps={workspace.followUps}
              onStartVisitForPatient={(p) => {
                setPreselectedPatient(p);
                setWorkerTab('voice');
              }}
            />
          )}

          {workerTab === 'voice' && (
            <VoiceAssistantView
              worker={activeUser}
              language={language}
              onLanguageChange={setLanguage}
              patients={workspace.patients}
              visits={workspace.visits}
              alertRules={workspace.alertRules}
              preselectedPatient={preselectedPatient}
              isOffline={isOffline}
              voiceReadbackEnabled={workspace.accessibility.voiceReadback}
              onConfirmSaveVisit={handleConfirmSaveVisit}
            />
          )}

          {workerTab === 'followups' && (
            <FollowUpsHubView
              followUps={workspace.followUps}
              patients={workspace.patients}
              visits={workspace.visits}
              inventory={workspace.inventory}
              dailyTarget={workspace.accessibility.dailyVisitTarget}
              onCompleteFollowUp={handleCompleteFollowUp}
              onRescheduleFollowUp={handleRescheduleFollowUp}
              onCreateFollowUp={handleCreateFollowUp}
              onApplyInventoryDelta={handleApplyInventoryDelta}
            />
          )}

          {workerTab === 'profile' && (
            <ProfileSettingsView
              user={activeUser}
              language={language}
              onLanguageChange={setLanguage}
              onSwitchRole={(r) => setRole(r)}
              accessibility={workspace.accessibility}
              onUpdateAccessibility={handleUpdateAccessibility}
              isOffline={simulatedOffline}
              onToggleOffline={setSimulatedOffline}
              offlineQueue={offlineQueue}
              onSyncNow={handleSyncNow}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>

        {/* Mobile/Tablet Bottom Thumb-Zone Navigation (<1024px) */}
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 h-16 px-1 grid grid-cols-5 items-center"
        >
          {[
            { id: 'home', label: copy.tabHome, icon: Home },
            { id: 'patients', label: copy.tabPatients, icon: Users },
            { id: 'voice', label: copy.tabVoice, icon: Mic },
            { id: 'followups', label: copy.tabFollowups, icon: CalendarClock },
            { id: 'profile', label: copy.tabProfile, icon: User },
          ].map((item) => {
            const Icon = item.icon;
            const active = workerTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setWorkerTab(item.id as WorkerTab)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                  active ? 'text-[#0F766E] font-bold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] tracking-tight truncate max-w-full px-1">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            className="fixed bottom-20 lg:bottom-6 right-4 z-50 bg-[#101C2C] text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 max-w-sm"
          >
            <CheckCircle2 className="w-4 h-4 text-[#16B8A6] shrink-0" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
