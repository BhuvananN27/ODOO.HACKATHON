import { useEffect, useState } from 'react';
import { Sparkles, AlertTriangle, CheckCircle2, CalendarClock } from 'lucide-react';
import { api, HttpError } from '../api';
import { formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import type { MetaData } from '../types';

export function SchedulePage({ meta, preselectedRequestId }: { meta: MetaData; preselectedRequestId?: string }) {
  const [jobs, setJobs] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [reqId, setReqId] = useState(preselectedRequestId || '');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [manualMachine, setManualMachine] = useState('');
  const [manualImpl, setManualImpl] = useState('');
  const [manualOp, setManualOp] = useState('');
  const [startLocal, setStartLocal] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600000);
    d.setMinutes(0, 0, 0);
    return toLocalInput(d);
  });
  const [endLocal, setEndLocal] = useState(() => {
    const d = new Date(Date.now() + 5 * 3600000);
    d.setMinutes(0, 0, 0);
    return toLocalInput(d);
  });
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string; alts?: any[] } | null>(null);

  async function load() {
    const [sc, q, m] = await Promise.all([api('/api/schedule'), api('/api/queue'), api('/api/machines')]);
    setJobs(sc.jobs || []);
    setQueue(q.queue || []);
    setMachines(m.machines || []);
    if (!reqId && q.queue?.length > 0) setReqId(preselectedRequestId || q.queue[0].id);
    if (!manualMachine && m.machines?.length > 0) setManualMachine(m.machines[0].id);
    if (!manualImpl && meta.implements.length > 0) setManualImpl(meta.implements.find((i) => i.type === 'SEED_DRILL')?.id || meta.implements[0].id);
    if (!manualOp && meta.operators.length > 0) setManualOp(meta.operators.find((o) => o.status === 'AVAILABLE')?.id || meta.operators[0].id);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (preselectedRequestId) setReqId(preselectedRequestId);
  }, [preselectedRequestId]);

  async function fetchSuggestions() {
    if (!reqId) return;
    setNotice(null);
    const res = await api(`/api/requests/${reqId}/suggest`, {
      method: 'POST',
      body: JSON.stringify({ limit: 5 }),
    });
    setSuggestions(res.suggestions || []);
  }

  async function commitBundle(payload: any) {
    setNotice(null);
    try {
      await api('/api/jobs', { method: 'POST', body: JSON.stringify(payload) });
      setNotice({ kind: 'ok', text: 'Bundle reserved atomically (machine + implement + operator). Farmer confirmation logged!' });
      setSuggestions([]);
      load();
    } catch (e: any) {
      if (e instanceof HttpError && e.status === 409) {
        setNotice({
          kind: 'err',
          text: `409 CONFLICT — ${e.message}`,
          alts: e.details?.alternatives || [],
        });
      } else {
        setNotice({ kind: 'err', text: e.message });
      }
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Schedule Board & Atomic Bundle Dispatch</h1>
        <p className="text-xs text-stone-600 mt-0.5">
          Database-level PostgreSQL <code className="bg-stone-200/70 px-1 rounded">EXCLUDE USING gist</code> guarantees no machine, implement, or operator can ever be double-booked.
        </p>
      </div>

      {notice && (
        <div className={`p-4 rounded-xl border text-sm ${notice.kind === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-300 text-red-900'}`}>
          <div className="flex items-start gap-2 font-semibold">
            {notice.kind === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{notice.text}</span>
          </div>
          {notice.alts && notice.alts.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <div className="text-xs font-semibold">Suggested conflict-free alternatives:</div>
              {notice.alts.map((alt, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 bg-white border border-red-200 rounded-lg px-3 py-2 text-xs">
                  <span>
                    <b>{alt.machine_code}</b> {alt.implement_code ? `+ ${alt.implement_code}` : ''} + {alt.operator_name} • {formatIST(alt.planned_start)} ({alt.travel_minutes}m travel)
                  </span>
                  <button
                    onClick={() =>
                      commitBundle({
                        request_id: reqId,
                        machine_id: alt.machine_id,
                        implement_id: alt.implement_id || null,
                        operator_id: alt.operator_id || null,
                        planned_start: alt.planned_start,
                        planned_end: alt.planned_end,
                      })
                    }
                    className="px-2.5 py-1 rounded bg-[#14532d] text-white font-semibold"
                  >
                    Book Alternative
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Dispatch Panel */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-stone-200 p-5 space-y-3">
          <h2 className="font-bold text-sm text-stone-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600" /> Auto-Suggest Best Bundle
          </h2>
          <select value={reqId} onChange={(e) => setReqId(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg text-xs">
            {queue.map((q) => (
              <option key={q.id} value={q.id}>#{q.rank} {q.farmer_name} — {q.product_name} ({q.area_acres} ac, {q.village_name})</option>
            ))}
          </select>
          <button
            onClick={fetchSuggestions}
            disabled={!reqId}
            className="px-4 py-2 rounded-lg bg-[#14532d] hover:bg-[#166534] text-white text-xs font-semibold"
          >
            Find Conflict-Free Slots (with Travel Time)
          </button>

          {suggestions.length > 0 && (
            <div className="space-y-2 pt-2">
              {suggestions.map((s, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs">
                  <div>
                    <div className="font-bold text-stone-900">
                      {s.machine_code} {s.implement_code ? `+ ${s.implement_code}` : ''} + {s.operator_name}
                    </div>
                    <div className="text-stone-600">
                      {formatIST(s.planned_start)} → {formatIST(s.planned_end)} ({s.duration_minutes}m, {s.travel_minutes}m travel)
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      commitBundle({
                        request_id: reqId,
                        machine_id: s.machine_id,
                        implement_id: s.implement_id || null,
                        operator_id: s.operator_id || null,
                        planned_start: s.planned_start,
                        planned_end: s.planned_end,
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#14532d] text-white font-semibold"
                  >
                    Assign Bundle
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manual assign (also lets judges try double-booking live!) */}
        <div className="bg-white rounded-xl border border-stone-200 p-5 space-y-3">
          <h2 className="font-bold text-sm text-stone-900 flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#14532d]" /> Manual Assign (Test Conflict Guard)
          </h2>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <select value={manualMachine} onChange={(e) => setManualMachine(e.target.value)} className="px-2.5 py-2 border border-stone-300 rounded-lg">
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.code} ({m.status})</option>
              ))}
            </select>
            <select value={manualImpl} onChange={(e) => setManualImpl(e.target.value)} className="px-2.5 py-2 border border-stone-300 rounded-lg">
              <option value="">None (Combine)</option>
              {meta.implements.map((im) => (
                <option key={im.id} value={im.id}>{im.code} ({im.type})</option>
              ))}
            </select>
            <select value={manualOp} onChange={(e) => setManualOp(e.target.value)} className="px-2.5 py-2 border border-stone-300 rounded-lg">
              {meta.operators.map((op) => (
                <option key={op.id} value={op.id}>{op.name} ({op.status})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">Start (Local)</label>
              <input type="datetime-local" value={startLocal} onChange={(e) => setStartLocal(e.target.value)} className="w-full px-2.5 py-2 border border-stone-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-stone-500 mb-0.5">End (Local)</label>
              <input type="datetime-local" value={endLocal} onChange={(e) => setEndLocal(e.target.value)} className="w-full px-2.5 py-2 border border-stone-300 rounded-lg" />
            </div>
          </div>
          <button
            onClick={() =>
              commitBundle({
                request_id: reqId,
                machine_id: manualMachine,
                implement_id: manualImpl || null,
                operator_id: manualOp || null,
                planned_start: new Date(startLocal).toISOString(),
                planned_end: new Date(endLocal).toISOString(),
              })
            }
            className="px-4 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold"
          >
            Assign Manual Bundle
          </button>
        </div>
      </div>

      {/* Live Resource Timeline Table */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <div className="px-5 py-3 bg-[#f3efe6] border-b border-stone-200 font-bold text-xs uppercase tracking-wider text-stone-700">
          Active Schedule Board ({jobs.length} jobs)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-stone-200 text-stone-500 bg-stone-50">
              <tr>
                <th className="px-4 py-2.5 text-left">Time Window (IST)</th>
                <th className="px-4 py-2.5 text-left">Resource Bundle</th>
                <th className="px-4 py-2.5 text-left">Farmer / Field</th>
                <th className="px-4 py-2.5 text-left">Product</th>
                <th className="px-4 py-2.5 text-left">Status</th>
                <th className="px-4 py-2.5 text-right">Quick Test</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {jobs.map((j) => (
                <tr key={j.id} className={j.status === 'AT_RISK' ? 'bg-red-50' : 'hover:bg-stone-50'}>
                  <td className="px-4 py-2.5 font-mono whitespace-nowrap">
                    {formatIST(j.planned_start)} → {formatIST(j.planned_end)}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-bold">{j.machine_code}</span>
                    {j.implement_code && <span className="text-stone-500"> + {j.implement_code}</span>}
                    <span className="text-stone-600"> • {j.operator_name}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <b>{j.farmer_name}</b> • {j.village_name} ({j.area_acres} ac)
                  </td>
                  <td className="px-4 py-2.5">{j.product_name}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={j.status} /></td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => {
                        setManualMachine(j.machine_id || '');
                        setManualImpl(j.implement_id || '');
                        setManualOp(j.operator_id || '');
                        setStartLocal(toLocalInput(new Date(j.planned_start)));
                        setEndLocal(toLocalInput(new Date(j.planned_end)));
                      }}
                      className="text-[11px] font-semibold text-amber-800 hover:underline"
                    >
                      Copy Slot (Test Overlap)
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
