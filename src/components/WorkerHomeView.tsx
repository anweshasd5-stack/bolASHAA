import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Mic,
  RefreshCw,
  ShieldAlert,
  Users,
  WifiOff,
} from 'lucide-react';
import { UI_COPY } from '../i18n/translations';
import type {
  FollowUp,
  LanguageCode,
  Patient,
  UserAccount,
  VisitRecord,
} from '../types';

interface WorkerHomeViewProps {
  worker: UserAccount;
  language: LanguageCode;
  patients: Patient[];
  visits: VisitRecord[];
  followUps: FollowUp[];
  dailyTarget: number;
  isOffline: boolean;
  pendingSyncCount: number;
  onStartVoiceVisit: (preselectedPatient?: Patient) => void;
  onOpenPatients: () => void;
  onOpenFollowUps: () => void;
  onSyncNow: () => void;
}

export const WorkerHomeView: React.FC<WorkerHomeViewProps> = ({
  worker,
  language,
  patients,
  visits,
  followUps,
  dailyTarget,
  isOffline,
  pendingSyncCount,
  onStartVoiceVisit,
  onOpenPatients,
  onOpenFollowUps,
  onSyncNow,
}) => {
  const copy = UI_COPY[language];
  const todayIso = new Date().toISOString().slice(0, 10);
  const formattedDate = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const workerVisits = visits.filter(
    (v) => v.workerId === worker.id || v.workerId === 'worker_sunita',
  );
  const visitsToday = workerVisits.filter((v) => v.visitDate === todayIso);
  const pendingFollowUps = followUps.filter((f) => f.status === 'pending');
  const dueTodayOrOverdue = pendingFollowUps.filter((f) => f.dueDate <= todayIso);
  const attentionRecords = workerVisits.filter(
    (v) => v.reviewStatus === 'pending_review' || v.riskLevel !== 'routine',
  );

  const priorityQueue = [...dueTodayOrOverdue].sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate),
  );
  const topPriority = priorityQueue[0];
  const topPriorityPatient = topPriority
    ? patients.find((p) => p.id === topPriority.patientId)
    : patients[0];

  const progressPct = Math.min(
    100,
    Math.round((visitsToday.length / Math.max(1, dailyTarget)) * 100),
  );
  const ringCircumference = 2 * Math.PI * 26;
  const ringOffset = ringCircumference - (progressPct / 100) * ringCircumference;

  return (
    <div className="space-y-6">
      {/* Two-Tone Empathy-Inspired Hero Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Primary Worker Action Card */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-slate-500">
                {formattedDate} · {worker.assignedArea}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#101C2C]">
                Namaste, {worker.name}
              </h1>
              <p className="text-sm text-slate-600 pt-1">
                Speak naturally in Marathi, Hindi, Odia, or English to log a visit in under 30 seconds.
              </p>
            </div>

            {/* SVG Daily Visit Progress Ring */}
            <div className="shrink-0 flex flex-col items-center">
              <svg width="68" height="68" viewBox="0 0 68 68" aria-label="Daily visit progress">
                <circle
                  cx="34"
                  cy="34"
                  r="26"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="6"
                />
                <circle
                  cx="34"
                  cy="34"
                  r="26"
                  fill="none"
                  stroke="#0F766E"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 34 34)"
                />
                <text
                  x="34"
                  y="38"
                  textAnchor="middle"
                  className="fill-[#101C2C] font-mono text-[13px] font-bold"
                >
                  {visitsToday.length}/{dailyTarget}
                </text>
              </svg>
              <span className="text-[11px] font-medium text-slate-500 mt-0.5">Today</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              onClick={() => onStartVoiceVisit()}
              className="flex-1 min-h-[60px] px-6 py-4 rounded-2xl bg-[#0F766E] hover:bg-[#0D655E] active:scale-[0.99] text-white font-bold text-base flex items-center justify-center gap-3 transition-all shadow-sm"
            >
              <Mic className="w-6 h-6 shrink-0" />
              <span>{copy.startVoiceVisit}</span>
            </button>

            {pendingSyncCount > 0 && (
              <button
                type="button"
                disabled={isOffline}
                onClick={onSyncNow}
                className="min-h-[60px] px-5 py-3 rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-amber-100 disabled:opacity-60"
              >
                {isOffline ? <WifiOff className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
                <span className="tabular-nums">
                  {pendingSyncCount} {copy.waitingSync}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Midnight Navy Priority Clinical Spotlight */}
        <div className="lg:col-span-5 bg-[#101C2C] text-white rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4 border border-[#18283A]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#16B8A6]">
              Next Priority Household
            </span>
            {topPriority && (
              <span className="text-xs font-mono text-[#F3B64B] tabular-nums">
                Due {topPriority.dueDate}
              </span>
            )}
          </div>

          {topPriorityPatient ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white">
                  {topPriorityPatient.fullName}
                </h2>
                <span className="text-xs font-mono text-[#7896B5]">
                  {topPriorityPatient.demoCode}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {topPriorityPatient.village} · {topPriorityPatient.pregnancyStage || topPriorityPatient.pregnancyStatus}
              </p>
              <p className="text-sm text-slate-200 bg-[#18283A] rounded-xl p-3 border border-white/10 leading-relaxed">
                {topPriority?.reason || topPriorityPatient.lastVisitSummary}
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-300">All scheduled priority visits are completed.</p>
          )}

          {topPriorityPatient && (
            <button
              type="button"
              onClick={() => onStartVoiceVisit(topPriorityPatient)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16B8A6] hover:bg-[#14A393] text-[#101C2C] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Mic className="w-4 h-4" />
              <span>Record Visit for {topPriorityPatient.fullName}</span>
            </button>
          )}
        </div>
      </section>

      {/* 4 Key Worker Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Visited Today</span>
          <div className="text-2xl sm:text-3xl font-display font-extrabold text-[#101C2C] tabular-nums">
            {visitsToday.length}
          </div>
          <span className="text-xs text-slate-500">{workerVisits.length} total logged</span>
        </div>

        <button
          type="button"
          onClick={onOpenFollowUps}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-1 text-left hover:border-slate-300 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500">Follow-Ups Due</span>
          <div className="text-2xl sm:text-3xl font-display font-extrabold text-[#101C2C] tabular-nums">
            {dueTodayOrOverdue.length}
          </div>
          <span className="text-xs text-[#0F766E] font-medium">
            {pendingFollowUps.length} total pending
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenPatients}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-1 text-left hover:border-slate-300 transition-colors"
        >
          <span className="text-xs font-medium text-slate-500">Active Patients</span>
          <div className="text-2xl sm:text-3xl font-display font-extrabold text-[#101C2C] tabular-nums">
            {patients.length}
          </div>
          <span className="text-xs text-slate-500">Synthetic demo register</span>
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Needs Attention</span>
          <div className="flex items-center gap-2">
            <span className="text-2xl sm:text-3xl font-display font-extrabold text-[#B45309] tabular-nums">
              {attentionRecords.length}
            </span>
            <ShieldAlert className="w-5 h-5 text-[#B45309]" />
          </div>
          <span className="text-xs text-slate-500">Flagged for human review</span>
        </div>
      </section>

      {/* Priority Route Planner + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#101C2C]">
                Priority Daily Visit Planner
              </h2>
              <p className="text-xs text-slate-500">
                Ordered by overdue & high-priority follow-ups
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenFollowUps}
              className="text-xs font-semibold text-[#0F766E] hover:underline whitespace-nowrap"
            >
              View All Tasks
            </button>
          </div>

          {priorityQueue.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-5 text-center space-y-2">
              <CheckCircle2 className="w-6 h-6 text-[#0F766E] mx-auto" />
              <p className="text-sm font-medium text-slate-700">
                All overdue and today’s follow-ups are completed.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {priorityQueue.slice(0, 5).map((item, idx) => {
                const patient = patients.find((p) => p.id === item.patientId);
                const overdue = item.dueDate < todayIso;
                return (
                  <div
                    key={item.id}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-slate-400 tabular-nums">
                          0{idx + 1}.
                        </span>
                        <span className="font-semibold text-sm text-[#101C2C] truncate">
                          {item.patientName}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            overdue ? 'text-[#B91C1C]' : 'text-[#B45309]'
                          }`}
                        >
                          {overdue ? 'Overdue' : 'Due Today'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {item.village} · {item.reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartVoiceVisit(patient)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-[#DDF5ED] text-[#101C2C] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      <Mic className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Visit</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenPatients}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#101C2C] inline-flex items-center justify-center gap-2"
            >
              <Users className="w-4 h-4 text-[#0F766E]" />
              <span>Patient Directory</span>
            </button>
            <button
              type="button"
              onClick={onOpenFollowUps}
              className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#101C2C] inline-flex items-center justify-center gap-2"
            >
              <CalendarClock className="w-4 h-4 text-[#0F766E]" />
              <span>Follow-Up Queue</span>
            </button>
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#101C2C]">
                Recent Visit Activity
              </h2>
              <p className="text-xs text-slate-500">
                Confirmed household records and honest sync status
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100">
            {workerVisits.slice(0, 5).map((visit) => (
              <div key={visit.id} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-sm text-[#101C2C] truncate">
                      {visit.patientName}
                    </span>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {visit.visitType} · {visit.visitDate}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      visit.syncStatus === 'waiting_to_sync'
                        ? 'text-[#B45309]'
                        : 'text-[#0F766E]'
                    }`}
                  >
                    {visit.syncStatus === 'waiting_to_sync' ? 'Waiting to sync' : 'Synced'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2">{visit.structuredSummary}</p>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  {visit.bpSystolic > 0 && (
                    <span className="font-mono tabular-nums">
                      BP {visit.bpSystolic}/{visit.bpDiastolic}
                    </span>
                  )}
                  {visit.riskLevel !== 'routine' && (
                    <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>
                        {visit.reviewStatus === 'reviewed' ? 'Reviewed' : 'Human Review Flag'}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
