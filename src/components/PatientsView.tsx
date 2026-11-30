import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  ChevronRight,
  Download,
  History,
  Mic,
  Search,
  User,
} from 'lucide-react';
import type { FollowUp, Patient, VisitRecord } from '../types';

interface PatientsViewProps {
  patients: Patient[];
  visits: VisitRecord[];
  followUps: FollowUp[];
  onStartVisitForPatient: (patient: Patient) => void;
}

export const PatientsView: React.FC<PatientsViewProps> = ({
  patients,
  visits,
  followUps,
  onStartVisitForPatient,
}) => {
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'urgent' | 'pregnant' | 'postnatal'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'bp'>('recent');
  const [selectedId, setSelectedId] = useState<string>(patients[0]?.id ?? '');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients
      .filter((p) => {
        if (filterStatus === 'urgent' && p.attentionStatus === 'routine') return false;
        if (filterStatus === 'pregnant' && p.category !== 'pregnant') return false;
        if (filterStatus === 'postnatal' && p.category !== 'postnatal') return false;
        if (!q) return true;
        return (
          p.fullName.toLowerCase().includes(q) ||
          p.village.toLowerCase().includes(q) ||
          p.demoCode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.fullName.localeCompare(b.fullName);
        if (sortBy === 'bp') return b.lastBpSystolic - a.lastBpSystolic;
        return b.lastVisitDate.localeCompare(a.lastVisitDate);
      });
  }, [patients, search, filterStatus, sortBy]);

  const selectedPatient =
    patients.find((p) => p.id === selectedId) ?? filtered[0] ?? patients[0];

  const patientVisits = useMemo(
    () =>
      selectedPatient
        ? visits
            .filter((v) => v.patientId === selectedPatient.id)
            .sort((a, b) => b.visitDate.localeCompare(a.visitDate))
        : [],
    [selectedPatient, visits],
  );

  const bpSeries = useMemo(
    () =>
      [...patientVisits]
        .filter((v) => v.bpSystolic > 0)
        .sort((a, b) => a.visitDate.localeCompare(b.visitDate)),
    [patientVisits],
  );

  const patientFollowUps = useMemo(
    () =>
      selectedPatient
        ? followUps
            .filter((f) => f.patientId === selectedPatient.id)
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        : [],
    [selectedPatient, followUps],
  );

  const exportPatientCsv = () => {
    if (!selectedPatient) return;
    const headers = ['Date', 'VisitType', 'BP', 'Stage', 'Symptoms', 'Medicines', 'Summary'];
    const rows = patientVisits.map((v) => [
      v.visitDate,
      v.visitType,
      v.bpSystolic > 0 ? `${v.bpSystolic}/${v.bpDiastolic}` : '',
      v.pregnancyStage,
      v.symptoms.join('; '),
      v.medicines.join('; '),
      `"${v.structuredSummary.replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedPatient.demoCode}_${selectedPatient.fullName.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Searchable Patient List */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-lg font-bold text-[#101C2C]">
              Patient Directory
            </h1>
            <p className="text-xs text-slate-500">
              {patients.length} synthetic patients · Tap to open Patient Memory
            </p>
          </div>
          <select
            aria-label="Sort patients"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'name' | 'bp')}
            className="min-h-[40px] rounded-xl border border-slate-200 bg-[#F8F7F2] px-3 text-xs font-semibold text-[#101C2C]"
          >
            <option value="recent">Recent Visit</option>
            <option value="name">Name A–Z</option>
            <option value="bp">Highest BP</option>
          </select>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, village, or DEMO-ID…"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-300 text-sm text-[#101C2C] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter patients">
          {[
            { id: 'all', label: 'All' },
            { id: 'urgent', label: 'Needs Attention' },
            { id: 'pregnant', label: 'Pregnant (ANC)' },
            { id: 'postnatal', label: 'Postnatal (PNC)' },
          ].map((tab) => {
            const active = filterStatus === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id as typeof filterStatus)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#101C2C] text-white'
                    : 'bg-[#F8F7F2] text-slate-700 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No synthetic patients match your search.
            </p>
          ) : (
            filtered.map((p) => {
              const active = selectedPatient?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full text-left py-3.5 px-3 rounded-xl transition-colors flex items-center justify-between gap-3 ${
                    active ? 'bg-[#DDF5ED]/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#101C2C] truncate">
                        {p.fullName}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">{p.demoCode}</span>
                      {p.attentionStatus !== 'routine' && (
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 ${
                            p.attentionStatus === 'urgent' ? 'text-[#D95B5B]' : 'text-[#B45309]'
                          }`}
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 truncate">
                      {p.village} · Last: {p.lastVisitDate}
                      {p.lastBpSystolic > 0 ? ` · BP ${p.lastBpSystolic}/${p.lastBpDiastolic}` : ''}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right: Patient Profile, BP Trend Sparkline & Confirmed Visit Timeline */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6">
        {!selectedPatient ? (
          <div className="py-12 text-center text-sm text-slate-500">
            Select a patient to view her longitudinal visit timeline.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#101C2C] text-white flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-extrabold text-[#101C2C]">
                      {selectedPatient.fullName}
                    </h2>
                    <span className="text-xs font-mono text-slate-500">
                      {selectedPatient.demoCode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {selectedPatient.age} yrs · {selectedPatient.village} ·{' '}
                    {selectedPatient.pregnancyStage || selectedPatient.pregnancyStatus}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportPatientCsv}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-[#101C2C] hover:bg-slate-50 inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartVisitForPatient(selectedPatient)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  <Mic className="w-4 h-4" />
                  <span>Start Voice Visit</span>
                </button>
              </div>
            </div>

            {/* Latest Measurements Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-3">
                <span className="block text-[11px] text-slate-500">Latest BP</span>
                <span className="font-mono font-bold text-base text-[#101C2C] tabular-nums">
                  {selectedPatient.lastBpSystolic > 0
                    ? `${selectedPatient.lastBpSystolic}/${selectedPatient.lastBpDiastolic}`
                    : 'Not recorded'}
                </span>
              </div>
              <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-3">
                <span className="block text-[11px] text-slate-500">Latest Weight</span>
                <span className="font-mono font-bold text-base text-[#101C2C] tabular-nums">
                  {selectedPatient.lastWeightKg > 0 ? `${selectedPatient.lastWeightKg} kg` : '—'}
                </span>
              </div>
              <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-3">
                <span className="block text-[11px] text-slate-500">Last Visit</span>
                <span className="font-mono font-semibold text-sm text-[#101C2C] tabular-nums">
                  {selectedPatient.lastVisitDate}
                </span>
              </div>
              <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-3">
                <span className="block text-[11px] text-slate-500">Next Follow-Up</span>
                <span className="font-mono font-semibold text-sm text-[#0F766E] tabular-nums">
                  {selectedPatient.nextFollowUpDate || 'Unscheduled'}
                </span>
              </div>
            </div>

            {/* Blood Pressure Longitudinal Trend Chart */}
            {bpSeries.length >= 2 && (
              <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#101C2C] inline-flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-[#0F766E]" />
                    Blood Pressure Progression (mmHg)
                  </span>
                  <span className="text-slate-500">Dashed line = 140 systolic threshold</span>
                </div>
                <svg viewBox="0 0 420 110" className="w-full h-24 overflow-visible">
                  {/* 140 threshold line */}
                  <line
                    x1="20"
                    y1={95 - ((140 - 60) / 120) * 75}
                    x2="400"
                    y2={95 - ((140 - 60) / 120) * 75}
                    stroke="#D95B5B"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  {/* Systolic line */}
                  <polyline
                    fill="none"
                    stroke="#0F766E"
                    strokeWidth="2.5"
                    points={bpSeries
                      .map((v, idx) => {
                        const x = 30 + (idx / Math.max(1, bpSeries.length - 1)) * 360;
                        const y = 95 - (Math.min(180, Math.max(60, v.bpSystolic)) - 60) / 120 * 75;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                  {bpSeries.map((v, idx) => {
                    const x = 30 + (idx / Math.max(1, bpSeries.length - 1)) * 360;
                    const y = 95 - (Math.min(180, Math.max(60, v.bpSystolic)) - 60) / 120 * 75;
                    const high = v.bpSystolic >= 140;
                    return (
                      <g key={v.id}>
                        <circle
                          cx={x}
                          cy={y}
                          r="4.5"
                          fill={high ? '#D95B5B' : '#0F766E'}
                        />
                        <text
                          x={x}
                          y={y - 8}
                          textAnchor="middle"
                          className="fill-[#101C2C] font-mono text-[10px] font-bold"
                        >
                          {v.bpSystolic}/{v.bpDiastolic}
                        </text>
                        <text
                          x={x}
                          y="108"
                          textAnchor="middle"
                          className="fill-slate-500 font-mono text-[9px]"
                        >
                          {v.visitDate.slice(5)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {/* Confirmed Visit Timeline */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-[#101C2C]">
                <History className="w-4 h-4 text-[#0F766E]" />
                <h3 className="font-display text-base font-bold">
                  Confirmed Visit Timeline ({patientVisits.length})
                </h3>
              </div>

              {patientVisits.length === 0 ? (
                <p className="text-sm text-slate-500">No confirmed visits recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {patientVisits.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#101C2C]">
                          {v.visitDate} · {v.visitType} · Worker: {v.workerName}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            v.syncStatus === 'waiting_to_sync'
                              ? 'text-[#B45309]'
                              : 'text-[#0F766E]'
                          }`}
                        >
                          {v.syncStatus === 'waiting_to_sync' ? 'Waiting to sync' : 'Confirmed & Synced'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {v.structuredSummary}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                        {v.bpSystolic > 0 && (
                          <span className="font-mono tabular-nums">
                            BP: {v.bpSystolic}/{v.bpDiastolic} mmHg
                          </span>
                        )}
                        {v.symptoms.length > 0 && (
                          <span>Symptoms: {v.symptoms.join(', ')}</span>
                        )}
                        {v.medicines.length > 0 && (
                          <span>Medicines: {v.medicines.join(', ')}</span>
                        )}
                      </div>
                      {v.riskFlags.length > 0 && (
                        <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-900">
                          {v.riskFlags.join(' · ')}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Follow-up History */}
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2 text-[#101C2C]">
                <CalendarClock className="w-4 h-4 text-[#0F766E]" />
                <h3 className="font-display text-sm font-bold">Follow-Up Tasks</h3>
              </div>
              {patientFollowUps.length === 0 ? (
                <p className="text-xs text-slate-500">No follow-up tasks scheduled.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {patientFollowUps.map((f) => (
                    <div key={f.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700">
                        {f.dueDate} · {f.reason}
                      </span>
                      <span
                        className={`font-semibold ${
                          f.status === 'completed' ? 'text-[#0F766E]' : 'text-[#B45309]'
                        }`}
                      >
                        {f.status === 'completed' ? 'Completed' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
