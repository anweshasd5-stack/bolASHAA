import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Download,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Users,
} from 'lucide-react';
import { DEMO_WORKERS } from '../lib/demoSeedData';
import type {
  AlertRule,
  AuditEvent,
  FollowUp,
  ReviewStatus,
  SupervisorTab,
  VisitRecord,
} from '../types';

interface SupervisorDashboardProps {
  visits: VisitRecord[];
  followUps: FollowUp[];
  alertRules: AlertRule[];
  auditEvents: AuditEvent[];
  pendingSyncCount: number;
  onReviewVisit: (visitId: string, status: ReviewStatus, notes: string) => void;
  onAssignFollowUp: (visit: VisitRecord) => void;
  onToggleRule: (ruleId: string) => void;
  onUpdateBpThreshold: (ruleId: string, sys: number, dia: number) => void;
  onSwitchToWorker: () => void;
  onResetDemo: () => void;
}

export const SupervisorDashboard: React.FC<SupervisorDashboardProps> = ({
  visits,
  followUps,
  alertRules,
  auditEvents,
  pendingSyncCount,
  onReviewVisit,
  onAssignFollowUp,
  onToggleRule,
  onUpdateBpThreshold,
  onSwitchToWorker,
  onResetDemo,
}) => {
  const [activeTab, setActiveTab] = useState<SupervisorTab>('overview');
  const [alertFilter, setAlertFilter] = useState<'pending_review' | 'all' | 'reviewed'>('pending_review');
  const [selectedVisitId, setSelectedVisitId] = useState<string>('');
  const [supervisorNote, setSupervisorNote] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);

  const pendingFollowUps = followUps.filter((f) => f.status === 'pending');
  const overdueFollowUps = pendingFollowUps.filter((f) => f.dueDate < todayIso);
  const completedFollowUps = followUps.filter((f) => f.status === 'completed');
  const flaggedVisits = visits.filter((v) => v.riskLevel !== 'routine' || v.reviewStatus !== 'none');
  const pendingReviewVisits = visits.filter((v) => v.reviewStatus === 'pending_review');

  const filteredAlerts = useMemo(() => {
    return flaggedVisits
      .filter((v) => {
        if (alertFilter === 'pending_review') return v.reviewStatus === 'pending_review';
        if (alertFilter === 'reviewed') {
          return v.reviewStatus === 'reviewed' || v.reviewStatus === 'escalated';
        }
        return true;
      })
      .sort((a, b) => b.visitDate.localeCompare(a.visitDate));
  }, [flaggedVisits, alertFilter]);

  const selectedVisit =
    visits.find((v) => v.id === selectedVisitId) ?? filteredAlerts[0] ?? flaggedVisits[0];

  // Real data-driven daily activity bars (last 7 days)
  const dailyTrend = useMemo(() => {
    const days: Array<{ label: string; iso: string; count: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
      const count = visits.filter((v) => v.visitDate === iso).length;
      days.push({ label, iso, count });
    }
    return days;
  }, [visits]);

  const maxDailyCount = Math.max(1, ...dailyTrend.map((d) => d.count));

  const alertDistribution = useMemo(() => {
    const routine = visits.filter((v) => v.riskLevel === 'routine').length;
    const attention = visits.filter((v) => v.riskLevel === 'attention').length;
    const urgent = visits.filter((v) => v.riskLevel === 'urgent').length;
    return { routine, attention, urgent };
  }, [visits]);

  const handleExportFieldCsv = () => {
    const escapeCell = (val: unknown) => {
      const s = String(val ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = [
      'Visit Date',
      'Patient Name',
      'Demo Code',
      'Village',
      'Visit Type',
      'ASHA Worker',
      'BP (mmHg)',
      'Weight (kg)',
      'Stage',
      'Symptoms',
      'Medicines',
      'Risk Level',
      'Review Status',
      'Reviewed By',
      'Sync Status',
    ];
    const rows = visits.map((v) => [
      v.visitDate,
      v.patientName,
      v.patientDemoCode,
      v.village,
      v.visitType,
      v.workerName,
      v.bpSystolic > 0 ? `${v.bpSystolic}/${v.bpDiastolic}` : '',
      v.weightKg > 0 ? v.weightKg : '',
      v.pregnancyStage,
      v.symptoms.join('; '),
      v.medicines.join('; '),
      v.riskLevel,
      v.reviewStatus,
      v.reviewedBy,
      v.syncStatus,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bolasha-field-report-${todayIso}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#101C2C] text-slate-100">
      {/* Executive Midnight Navy Header */}
      <header className="border-b border-white/10 bg-[#101C2C]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#16B8A6] text-[#101C2C] flex items-center justify-center font-display font-extrabold shrink-0">
              B
            </div>
            <span className="font-display font-bold text-base sm:text-lg text-white truncate">
              BolASHA Supervisor Command Centre
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportFieldCsv}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-white/15 bg-[#18283A] hover:bg-slate-700 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#16B8A6]" />
              <span className="hidden md:inline">Export Field Report (CSV)</span>
              <span className="md:hidden">CSV</span>
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-white/15 bg-[#18283A] hover:bg-slate-700 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
            <button
              type="button"
              onClick={onSwitchToWorker}
              className="min-h-[40px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#16B8A6] hover:bg-[#14A393] text-[#101C2C] text-xs font-bold whitespace-nowrap"
            >
              <span className="hidden sm:inline">Switch to ASHA App</span>
              <span className="sm:hidden">ASHA App</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Sub-Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview & Analytics', icon: Activity },
            { id: 'alerts', label: `Alert Review Queue (${pendingReviewVisits.length})`, icon: ShieldAlert },
            { id: 'workers', label: 'Worker Activity & Audit', icon: Users },
            { id: 'rules', label: 'Warning Rules', icon: Sliders },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as SupervisorTab)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#16B8A6] text-[#101C2C]'
                    : 'bg-[#18283A] text-slate-300 hover:bg-slate-800 border border-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* 6 Overview KPI Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-[#18283A] border border-white/10 rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[#7896B5]">Assigned Workers</span>
            <div className="font-display text-2xl font-extrabold text-white tabular-nums">
              {DEMO_WORKERS.length}
            </div>
          </div>
          <div className="bg-[#18283A] border border-white/10 rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[#7896B5]">Visits Completed</span>
            <div className="font-display text-2xl font-extrabold text-white tabular-nums">
              {visits.length}
            </div>
          </div>
          <div className="bg-[#18283A] border border-white/10 rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[#7896B5]">Follow-Ups Due</span>
            <div className="font-display text-2xl font-extrabold text-[#16B8A6] tabular-nums">
              {pendingFollowUps.length}
            </div>
          </div>
          <div className="bg-[#18283A] border border-white/10 rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[#7896B5]">Overdue Follow-Ups</span>
            <div className="font-display text-2xl font-extrabold text-[#F3B64B] tabular-nums">
              {overdueFollowUps.length}
            </div>
          </div>
          <div className="bg-[#18283A] border border-white/10 rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[#7896B5]">Needs Human Review</span>
            <div className="font-display text-2xl font-extrabold text-[#D95B5B] tabular-nums">
              {pendingReviewVisits.length}
            </div>
          </div>
          <div className="bg-[#18283A] border border-white/10 rounded-2xl p-4 space-y-1">
            <span className="text-xs text-[#7896B5]">Unsynced Offline</span>
            <div className="font-display text-2xl font-extrabold text-slate-200 tabular-nums">
              {pendingSyncCount}
            </div>
          </div>
        </section>

        {/* Overview & Analytics */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 7-Day Visit Trend */}
            <section className="lg:col-span-7 bg-[#18283A] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    7-Day Confirmed Visit Trend
                  </h2>
                  <p className="text-xs text-[#7896B5]">Computed directly from recorded demo visits</p>
                </div>
                <span className="text-xs font-mono text-[#16B8A6] tabular-nums">
                  {visits.length} total
                </span>
              </div>

              <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
                {dailyTrend.map((d) => {
                  const pct = Math.max(8, Math.round((d.count / maxDailyCount) * 100));
                  return (
                    <div key={d.iso} className="flex flex-col items-center justify-end h-full gap-2">
                      <span className="text-xs font-mono text-slate-300 tabular-nums">
                        {d.count}
                      </span>
                      <div className="w-full max-w-[36px] bg-[#101C2C] rounded-lg h-28 flex items-end overflow-hidden border border-white/5">
                        <div
                          className="w-full bg-[#16B8A6] rounded-t-lg transition-all"
                          style={{ height: `${d.count === 0 ? 6 : pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-[#7896B5]">{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Alert & Follow-Up Distribution */}
            <section className="lg:col-span-5 bg-[#18283A] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  Alert & Follow-Up Breakdown
                </h2>
                <p className="text-xs text-[#7896B5]">
                  Decision-support flags requiring ANM / supervisor verification
                </p>
              </div>

              <div className="space-y-3">
                {[
                  { label: 'Routine Visits', count: alertDistribution.routine, color: 'bg-[#16B8A6]' },
                  { label: 'Attention Flagged', count: alertDistribution.attention, color: 'bg-[#F3B64B]' },
                  { label: 'Urgent Human Review', count: alertDistribution.urgent, color: 'bg-[#D95B5B]' },
                ].map((row) => {
                  const pct = visits.length ? Math.round((row.count / visits.length) * 100) : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-200">{row.label}</span>
                        <span className="font-mono text-slate-300 tabular-nums">
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#101C2C] overflow-hidden">
                        <div className={`h-full ${row.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-white/10 pt-4 flex items-center justify-between text-xs">
                <span className="text-[#7896B5]">Follow-Up Completion Rate</span>
                <span className="font-mono font-bold text-white tabular-nums">
                  {followUps.length
                    ? `${Math.round((completedFollowUps.length / followUps.length) * 100)}%`
                    : '0%'}{' '}
                  ({completedFollowUps.length}/{followUps.length})
                </span>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('alerts')}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#16B8A6] hover:bg-[#14A393] text-[#101C2C] text-xs font-bold"
              >
                Open Pending Review Queue ({pendingReviewVisits.length})
              </button>
            </section>
          </div>
        )}

        {/* Alert Management & Human Review Queue */}
        {activeTab === 'alerts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 bg-[#18283A] border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'pending_review', label: `Pending (${pendingReviewVisits.length})` },
                  { id: 'reviewed', label: 'Reviewed / Escalated' },
                  { id: 'all', label: `All Flagged (${flaggedVisits.length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAlertFilter(f.id as typeof alertFilter)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      alertFilter === f.id
                        ? 'bg-[#16B8A6] text-[#101C2C]'
                        : 'bg-[#101C2C] text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredAlerts.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#7896B5]">
                  No records match this filter.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {filteredAlerts.map((v) => {
                    const active = selectedVisit?.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setSelectedVisitId(v.id)}
                        className={`w-full text-left py-3.5 px-3 rounded-xl transition-colors space-y-1 ${
                          active ? 'bg-[#101C2C] border border-[#16B8A6]/40' : 'hover:bg-[#101C2C]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-white">{v.patientName}</span>
                          <span
                            className={`text-xs font-bold ${
                              v.riskLevel === 'urgent' ? 'text-[#D95B5B]' : 'text-[#F3B64B]'
                            }`}
                          >
                            {v.riskLevel.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-xs text-[#7896B5]">
                          {v.workerName} · {v.village} · {v.visitDate}
                        </p>
                        <p className="text-xs text-slate-300 line-clamp-1">
                          {v.riskFlags[0] || v.structuredSummary}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="lg:col-span-7 bg-[#18283A] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
              {!selectedVisit ? (
                <p className="py-12 text-center text-sm text-[#7896B5]">
                  Select an alert record on the left to review details.
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-white">
                        {selectedVisit.patientName} ({selectedVisit.patientDemoCode})
                      </h2>
                      <p className="text-xs text-[#7896B5] mt-0.5">
                        {selectedVisit.village} · {selectedVisit.visitType} · Worker: {selectedVisit.workerName} · {selectedVisit.visitDate}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#F3B64B] tabular-nums">
                      Status: {selectedVisit.reviewStatus.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#101C2C] p-3 border border-white/5">
                      <span className="block text-[11px] text-[#7896B5]">Blood Pressure</span>
                      <span className="font-mono font-bold text-base text-[#F3B64B] tabular-nums">
                        {selectedVisit.bpSystolic > 0
                          ? `${selectedVisit.bpSystolic}/${selectedVisit.bpDiastolic} mmHg`
                          : 'Not recorded'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#101C2C] p-3 border border-white/5">
                      <span className="block text-[11px] text-[#7896B5]">Stage</span>
                      <span className="text-sm font-semibold text-white">
                        {selectedVisit.pregnancyStage || 'General'}
                      </span>
                    </div>
                    <div className="rounded-xl bg-[#101C2C] p-3 border border-white/5">
                      <span className="block text-[11px] text-[#7896B5]">Sync Status</span>
                      <span className="text-sm font-semibold text-[#16B8A6]">
                        {selectedVisit.syncStatus === 'waiting_to_sync' ? 'Waiting to sync' : 'Synced'}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#101C2C] border border-[#D95B5B]/40 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#F3B64B]">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Triggered Warning Rules (Human Decision Support Only)</span>
                    </div>
                    <ul className="list-disc pl-5 text-xs text-slate-200 space-y-1">
                      {selectedVisit.riskFlags.map((flag, i) => (
                        <li key={i}>{flag}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-[#101C2C] p-4 border border-white/5 space-y-1.5">
                    <span className="text-xs font-semibold text-[#7896B5]">Spoken Transcript</span>
                    <p className="text-sm text-slate-200 leading-relaxed">{selectedVisit.transcript}</p>
                  </div>

                  {selectedVisit.reviewNotes && (
                    <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/30 p-3 text-xs text-emerald-200">
                      Supervisor Note ({selectedVisit.reviewedBy}): {selectedVisit.reviewNotes}
                    </div>
                  )}

                  <div className="space-y-3 border-t border-white/10 pt-4">
                    <label className="block text-xs font-semibold text-[#7896B5]">
                      Supervisor Review Note / Clinical Action Taken
                    </label>
                    <input
                      type="text"
                      value={supervisorNote}
                      onChange={(e) => setSupervisorNote(e.target.value)}
                      placeholder="e.g., Called ANM Sunita & patient family; PHC checkup scheduled tomorrow"
                      className="w-full min-h-[44px] rounded-xl bg-[#101C2C] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onReviewVisit(
                            selectedVisit.id,
                            'reviewed',
                            supervisorNote.trim() || 'Reviewed by Supervisor — follow-up protocol confirmed.',
                          );
                          setSupervisorNote('');
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#16B8A6] hover:bg-[#14A393] text-[#101C2C] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Reviewed & Cleared</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onReviewVisit(
                            selectedVisit.id,
                            'escalated',
                            supervisorNote.trim() || 'Escalated to Block PHC Medical Officer.',
                          );
                          setSupervisorNote('');
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#D95B5B] hover:bg-red-700 text-white text-xs font-bold"
                      >
                        Escalate to PHC
                      </button>
                      <button
                        type="button"
                        onClick={() => onAssignFollowUp(selectedVisit)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#101C2C] border border-white/15 hover:bg-slate-800 text-white text-xs font-semibold"
                      >
                        Assign Urgent Follow-Up
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        )}

        {/* Worker Activity & Audit Log */}
        {activeTab === 'workers' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-7 bg-[#18283A] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-white">
                Worker-Wise Activity Summary
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[#7896B5]">
                    <tr>
                      <th className="py-2.5 pr-3">Worker</th>
                      <th className="py-2.5 pr-3">Cluster</th>
                      <th className="py-2.5 pr-3 text-right">Visits</th>
                      <th className="py-2.5 pr-3 text-right">Pending Tasks</th>
                      <th className="py-2.5 text-right">Flagged</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {DEMO_WORKERS.map((w) => {
                      const wVisits = visits.filter((v) => v.workerId === w.id);
                      const wPending = followUps.filter(
                        (f) => f.workerId === w.id && f.status === 'pending',
                      );
                      const wFlags = wVisits.filter((v) => v.reviewStatus === 'pending_review');
                      return (
                        <tr key={w.id}>
                          <td className="py-3 pr-3 font-semibold text-white">{w.name}</td>
                          <td className="py-3 pr-3 text-slate-300">{w.area}</td>
                          <td className="py-3 pr-3 text-right font-mono tabular-nums text-white">
                            {wVisits.length}
                          </td>
                          <td className="py-3 pr-3 text-right font-mono tabular-nums text-[#F3B64B]">
                            {wPending.length}
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums text-[#D95B5B]">
                            {wFlags.length}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="lg:col-span-5 bg-[#18283A] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-[#16B8A6]" />
                <h2 className="font-display text-base font-bold text-white">Audit History</h2>
              </div>
              <div className="divide-y divide-white/10 max-h-72 overflow-y-auto">
                {auditEvents.map((ev) => (
                  <div key={ev.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="font-semibold text-white">
                      {ev.actor} · {ev.action}
                    </div>
                    <div className="text-[#7896B5]">
                      {ev.target} · {new Date(ev.timestampIso).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Configurable Warning-Sign Rules */}
        {activeTab === 'rules' && (
          <section className="bg-[#18283A] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Configurable Demonstration Warning Rules
              </h2>
              <p className="text-xs text-[#7896B5]">
                Demo thresholds only — must be validated by qualified public health authorities prior to clinical deployment.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {alertRules.map((rule) => (
                <div
                  key={rule.id}
                  className="rounded-xl bg-[#101C2C] border border-white/10 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-white">{rule.title}</h3>
                      <p className="text-xs text-slate-300 mt-1">{rule.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleRule(rule.id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                        rule.enabled
                          ? 'bg-[#16B8A6] text-[#101C2C]'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {rule.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  {rule.code === 'HIGH_BP' && (
                    <div className="flex items-center gap-3 pt-1 text-xs">
                      <label className="text-[#7896B5]">
                        Systolic ≥
                        <input
                          type="number"
                          value={rule.bpSystolicThreshold}
                          onChange={(e) =>
                            onUpdateBpThreshold(
                              rule.id,
                              Number(e.target.value) || 140,
                              rule.bpDiastolicThreshold,
                            )
                          }
                          className="ml-2 w-16 rounded-lg bg-[#18283A] border border-white/15 px-2 py-1 font-mono text-white"
                        />
                      </label>
                      <label className="text-[#7896B5]">
                        Diastolic ≥
                        <input
                          type="number"
                          value={rule.bpDiastolicThreshold}
                          onChange={(e) =>
                            onUpdateBpThreshold(
                              rule.id,
                              rule.bpSystolicThreshold,
                              Number(e.target.value) || 90,
                            )
                          }
                          className="ml-2 w-16 rounded-lg bg-[#18283A] border border-white/15 px-2 py-1 font-mono text-white"
                        />
                      </label>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
