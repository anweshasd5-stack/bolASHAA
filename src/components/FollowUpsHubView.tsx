import React, { useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Package,
  Plus,
  TrendingUp,
} from 'lucide-react';
import type { FollowUp, InventoryItem, Patient, VisitRecord } from '../types';

interface FollowUpsHubViewProps {
  followUps: FollowUp[];
  patients: Patient[];
  visits: VisitRecord[];
  inventory: InventoryItem[];
  dailyTarget: number;
  onCompleteFollowUp: (id: string) => void;
  onRescheduleFollowUp: (id: string, newDueDate: string) => void;
  onCreateFollowUp: (payload: {
    patientId: string;
    dueDate: string;
    priority: FollowUp['priority'];
    reason: string;
  }) => void;
  onApplyInventoryDelta: (itemId: string, delta: number, note: string) => void;
}

export const FollowUpsHubView: React.FC<FollowUpsHubViewProps> = ({
  followUps,
  patients,
  visits,
  inventory,
  dailyTarget,
  onCompleteFollowUp,
  onRescheduleFollowUp,
  onCreateFollowUp,
  onApplyInventoryDelta,
}) => {
  const [section, setSection] = useState<'followups' | 'supplies' | 'activity'>('followups');
  const [bucket, setBucket] = useState<'due_today' | 'overdue' | 'upcoming' | 'completed'>('overdue');
  const [newPatientId, setNewPatientId] = useState(patients[0]?.id ?? '');
  const [newDueDate, setNewDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [newPriority, setNewPriority] = useState<FollowUp['priority']>('priority');
  const [newReason, setNewReason] = useState('');

  // Voice/Text Supply Command with explicit confirmation
  const [supplyCommand, setSupplyCommand] = useState('');
  const [pendingSupplyConfirm, setPendingSupplyConfirm] = useState<{
    itemId: string;
    itemName: string;
    delta: number;
    note: string;
  } | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const overdueList = followUps.filter((f) => f.status === 'pending' && f.dueDate < todayIso);
  const dueTodayList = followUps.filter((f) => f.status === 'pending' && f.dueDate === todayIso);
  const upcomingList = followUps.filter((f) => f.status === 'pending' && f.dueDate > todayIso);
  const completedList = followUps.filter((f) => f.status === 'completed');

  const activeList =
    bucket === 'overdue'
      ? overdueList
      : bucket === 'due_today'
        ? dueTodayList
        : bucket === 'upcoming'
          ? upcomingList
          : completedList;

  const parseSupplyCommand = () => {
    const text = supplyCommand.trim();
    if (!text) return;
    const numMatch = text.match(/(\d+|one|two|three|four|five|ten)/i);
    const wordMap: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10 };
    const qty = numMatch
      ? Number(numMatch[1]) || wordMap[numMatch[1].toLowerCase()] || 1
      : 1;
    const isRemove = /remove|subtract|used|distributed|minus|issue/i.test(text);
    const delta = isRemove ? -qty : qty;

    const matchedItem =
      inventory.find((item) => {
        const lower = text.toLowerCase();
        if (lower.includes('iron') || lower.includes('ifa')) return item.id === 'inv_ifa';
        if (lower.includes('calcium')) return item.id === 'inv_calcium';
        if (lower.includes('ors')) return item.id === 'inv_ors';
        if (lower.includes('paracetamol')) return item.id === 'inv_paracetamol';
        return lower.includes(item.name.toLowerCase());
      }) ?? inventory[0];

    if (matchedItem) {
      setPendingSupplyConfirm({
        itemId: matchedItem.id,
        itemName: matchedItem.name,
        delta,
        note: text,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'followups', label: `Follow-Ups (${followUps.filter((f) => f.status === 'pending').length} Pending)` },
            { id: 'supplies', label: 'Medicine & Supply Stock' },
            { id: 'activity', label: 'Work & Activity Register' },
          ].map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id as typeof section)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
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
      </div>

      {/* Section 1: Follow-Ups */}
      {section === 'followups' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'overdue', label: `Overdue (${overdueList.length})` },
                { id: 'due_today', label: `Due Today (${dueTodayList.length})` },
                { id: 'upcoming', label: `Upcoming (${upcomingList.length})` },
                { id: 'completed', label: `Completed (${completedList.length})` },
              ].map((b) => {
                const active = bucket === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBucket(b.id as typeof bucket)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-[#F8F7F2] text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>

            {activeList.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No follow-ups in this bucket.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeList.map((f) => (
                  <div
                    key={f.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#101C2C]">{f.patientName}</span>
                        <span className="text-xs text-slate-500">{f.village}</span>
                        <span
                          className={`text-xs font-semibold ${
                            f.priority === 'urgent'
                              ? 'text-[#D95B5B]'
                              : f.priority === 'priority'
                                ? 'text-[#B45309]'
                                : 'text-[#0F766E]'
                          }`}
                        >
                          {f.priority.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700">{f.reason}</p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        Due: {f.dueDate}
                        {f.completedAt ? ` · Completed: ${f.completedAt}` : ''}
                      </p>
                    </div>

                    {f.status === 'pending' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const next = new Date();
                            next.setDate(next.getDate() + 3);
                            onRescheduleFollowUp(f.id, next.toISOString().slice(0, 10));
                          }}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>+3 Days</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onCompleteFollowUp(f.id)}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Mark Completed</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Create Follow-Up Form */}
          <section className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#101C2C]">
              Schedule Follow-Up Task
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Patient</label>
                <select
                  value={newPatientId}
                  onChange={(e) => setNewPatientId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.village})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Due Date</label>
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Priority</label>
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value as FollowUp['priority'])}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm bg-white"
                >
                  <option value="routine">Routine</option>
                  <option value="priority">Priority</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Reason *</label>
                <input
                  type="text"
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  placeholder="e.g., Repeat BP check"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm"
                />
              </div>
              <button
                type="button"
                disabled={!newReason.trim() || !newPatientId}
                onClick={() => {
                  onCreateFollowUp({
                    patientId: newPatientId,
                    dueDate: newDueDate,
                    priority: newPriority,
                    reason: newReason.trim(),
                  });
                  setNewReason('');
                }}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#101C2C] hover:bg-[#18283A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
                <span>Add Follow-Up</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Section 2: Medicine & Supply Tracker */}
      {section === 'supplies' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-[#101C2C]">
                  ASHA Kit Supply Inventory
                </h2>
                <p className="text-xs text-slate-500">
                  Tracks physical kit stock only — distinct from patient treatment recommendations.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={supplyCommand}
                onChange={(e) => setSupplyCommand(e.target.value)}
                placeholder='Command e.g. "Add 5 iron tablet strips to available stock"'
                className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
              />
              <button
                type="button"
                disabled={!supplyCommand.trim()}
                onClick={parseSupplyCommand}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#101C2C] text-white text-sm font-semibold disabled:opacity-40 whitespace-nowrap"
              >
                Preview Stock Change
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSupplyCommand('Add 5 iron tablet strips to the available stock')}
              className="text-xs font-medium text-[#0F766E] hover:underline"
            >
              Try sample command: “Add 5 iron tablet strips to the available stock”
            </button>

            {pendingSupplyConfirm && (
              <div className="rounded-xl bg-[#DDF5ED] border border-[#16B8A6] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-sm text-[#101C2C]">
                  <span className="font-bold">Confirm inventory change:</span>{' '}
                  {pendingSupplyConfirm.delta > 0 ? '+' : ''}
                  {pendingSupplyConfirm.delta} on {pendingSupplyConfirm.itemName}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingSupplyConfirm(null)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyInventoryDelta(
                        pendingSupplyConfirm.itemId,
                        pendingSupplyConfirm.delta,
                        pendingSupplyConfirm.note,
                      );
                      setPendingSupplyConfirm(null);
                      setSupplyCommand('');
                    }}
                    className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold"
                  >
                    Confirm Update
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {inventory.map((item) => {
                const lowStock = item.availableQty <= item.minStockLevel;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-[#0F766E]" />
                        <span className="font-bold text-sm text-[#101C2C]">{item.name}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        Min level: {item.minStockLevel} {item.unit}
                      </p>
                      {lowStock && (
                        <p className="text-xs font-semibold text-[#B45309] inline-flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Low stock warning</span>
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-2xl font-extrabold text-[#101C2C] tabular-nums">
                        {item.availableQty}
                      </div>
                      <div className="text-[11px] text-slate-500">{item.unit}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Section 3: Work & Activity Register */}
      {section === 'activity' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#0F766E]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#101C2C]">
                Personal Activity Register
              </h2>
              <p className="text-xs text-slate-500">
                Tracks recorded visits and follow-ups only — does not calculate official government incentive eligibility or payments.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Total Confirmed Visits</span>
              <div className="font-display text-2xl font-extrabold text-[#101C2C] tabular-nums mt-1">
                {visits.length}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Follow-Ups Completed</span>
              <div className="font-display text-2xl font-extrabold text-[#0F766E] tabular-nums mt-1">
                {completedList.length}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Pending Tasks</span>
              <div className="font-display text-2xl font-extrabold text-[#B45309] tabular-nums mt-1">
                {followUps.filter((f) => f.status === 'pending').length}
              </div>
            </div>
            <div className="rounded-xl bg-[#F8F7F2] border border-slate-200 p-4">
              <span className="text-xs text-slate-500">Daily Visit Target</span>
              <div className="font-display text-2xl font-extrabold text-[#101C2C] tabular-nums mt-1">
                {dailyTarget} / day
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
