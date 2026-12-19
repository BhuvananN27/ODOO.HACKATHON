import { useEffect, useState } from 'react';
import { ShieldAlert, Sparkles, AlertTriangle, Users } from 'lucide-react';
import { api } from '../api';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';

export function QueuePage({ onGoSchedule }: { onGoSchedule: (reqId: string) => void }) {
  const [queue, setQueue] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [overrideTarget, setOverrideTarget] = useState<any>(null);
  const [priority, setPriority] = useState(100);
  const [reason, setReason] = useState('');

  async function load() {
    const res = await api('/api/queue');
    setQueue(res.queue || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function submitOverride() {
    setErr('');
    try {
      await api(`/api/queue/${overrideTarget.id}/override`, {
        method: 'POST',
        body: JSON.stringify({ priority_override: Number(priority), reason }),
      });
      setOverrideTarget(null);
      setReason('');
      setMsg('Priority override logged permanently and flagged in queue + owner audit.');
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Fair Visible Queue</h1>
        <p className="text-xs text-stone-600 mt-0.5">
          Deterministic order: manual overrides (flagged & audited) → sow-by urgency bucket → request timestamp (FIFO) → group block.
        </p>
      </div>

      {msg && <div className="px-4 py-2.5 rounded-lg bg-orange-50 border border-orange-200 text-xs font-medium text-orange-900">{msg}</div>}

      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#f3efe6] border-b border-stone-200 text-[11px] uppercase tracking-wider text-stone-600">
              <tr>
                <th className="px-4 py-3 text-left">Rank</th>
                <th className="px-4 py-3 text-left">Farmer / Village</th>
                <th className="px-4 py-3 text-left">Field & Product</th>
                <th className="px-4 py-3 text-left">Urgency</th>
                <th className="px-4 py-3 text-left">Flags</th>
                <th className="px-4 py-3 text-left">Requested</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {queue.map((q) => (
                <tr key={q.id} className={q.priority_override > 0 ? 'bg-orange-50/40' : 'hover:bg-stone-50'}>
                  <td className="px-4 py-3 font-mono font-extrabold text-base text-[#14532d]">#{q.rank}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-stone-900">{q.farmer_name}</div>
                    <div className="text-xs text-stone-500 flex items-center gap-2">
                      <span>{q.village_name}</span>
                      {q.group_name && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                          <Users className="w-3 h-3" /> Group Rate
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-stone-900">{q.product_name}</div>
                    <div className="text-xs text-stone-500">{q.field_label} • <b>{q.area_acres}</b> ac</div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={q.urgency_label} />
                    {q.sow_by && <div className="text-[10px] text-stone-500 mt-0.5">Sow by {String(q.sow_by).slice(0, 10)}</div>}
                  </td>
                  <td className="px-4 py-3 space-y-1">
                    {q.priority_override > 0 && (
                      <div>
                        <StatusBadge status="OVERRIDE" label={`OVERRIDE (+${q.priority_override})`} />
                        <div className="text-[10px] text-orange-800 mt-0.5 max-w-[190px]">"{q.override_reason}"</div>
                      </div>
                    )}
                    {q.overdue_flag && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded">
                        <AlertTriangle className="w-3 h-3" /> Dues {formatINR(q.farmer_dues_paise)}
                      </div>
                    )}
                    {q.priority_override === 0 && !q.overdue_flag && <span className="text-[11px] text-stone-400">Fair FIFO</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-500">{formatIST(q.requested_at)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                    <button
                      onClick={() => onGoSchedule(q.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#14532d] hover:bg-[#166534] text-white text-xs font-semibold"
                    >
                      <Sparkles className="w-3 h-3" /> Suggest / Assign
                    </button>
                    <button
                      onClick={() => {
                        setOverrideTarget(q);
                        setErr('');
                        setReason('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-orange-300 bg-orange-50 hover:bg-orange-100 text-orange-900 text-xs font-semibold"
                    >
                      <ShieldAlert className="w-3 h-3" /> Override
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={!!overrideTarget}
        title="Priority Override (Mandatory Audit Reason)"
        subtitle={overrideTarget ? `${overrideTarget.farmer_name} — currently #${overrideTarget.rank}` : ''}
        onClose={() => setOverrideTarget(null)}
      >
        <div className="space-y-3 text-sm">
          <div className="p-3 rounded-lg bg-orange-50 border border-orange-200 text-xs text-orange-900">
            Every override is permanently logged in <b>QueueEvent</b> and <b>AuditLog</b>, displays an orange badge on the public queue, and is reported to the Owner.
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Priority Weight</label>
            <input type="number" value={priority} onChange={(e) => setPriority(Number(e.target.value))} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Mandatory Reason (try leaving empty to test T6!)</label>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="w-full px-3 py-2 border border-stone-300 rounded-lg" placeholder="e.g., Seed soaked in rain, must sow within 12h" />
          </div>
          {err && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">{err}</div>}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setOverrideTarget(null)} className="px-4 py-2 rounded-lg border border-stone-300 text-xs font-semibold">Cancel</button>
            <button onClick={submitOverride} className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold">Apply Audited Override</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
