import { useEffect, useState } from 'react';
import { Sparkles, AlertTriangle, CheckCircle2, CalendarClock, XCircle } from 'lucide-react';
import { api, HttpError } from '../api';
import { formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import type { MetaData } from '../types';

export function SchedulePage({ meta, preselectedRequestId }: { meta: MetaData; preselectedRequestId?: string }) {
  const toast = useToast();
  const [jobs, setJobs] = useState<any[]>([]);
  const [queue, setQueue] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [reqId, setReqId] = useState(preselectedRequestId || '');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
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
    setSearching(true);
    try {
      const res = await api(`/api/requests/${reqId}/suggest`, {
        method: 'POST',
        body: JSON.stringify({ limit: 5 }),
      });
      setSuggestions(res.suggestions || []);
    } finally {
      setTimeout(() => setSearching(false), 350);
    }
  }

  async function commitBundle(payload: any) {
    setNotice(null);
    try {
      await api('/api/jobs', { method: 'POST', body: JSON.stringify(payload) });
      toast('Bundle reserved atomically!', 'success');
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

  async function cancelJob(jobId: string) {
    try {
      await api(`/api/jobs/${jobId}/cancel`, { method: 'POST', body: JSON.stringify({ reason: 'Cancelled from dispatch board' }) });
      toast('Job cancelled & reservations released.', 'info');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  }

  const activeReq = queue.find((q) => q.id === reqId);

  return (
    <div className="space-y-6">
      <div>
        <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">On-Demand Logistics</span>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141619]">Live Dispatch & Bundle Scheduler</h1>
        <p className="text-xs text-neutral-500 mt-0.5">
          PostgreSQL <code className="bg-black/5 px-1.5 py-0.5 rounded font-mono">EXCLUDE USING gist</code> enforces zero double-booking atomically across machine, implement & operator.
        </p>
      </div>

      {notice && (
        <div className={`p-4 rounded-2xl border text-sm ${notice.kind === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-300 text-rose-900'}`}>
          <div className="flex items-start gap-2 font-bold">
            {notice.kind === 'ok' ? <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" /> : <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{notice.text}</span>
          </div>
          {notice.alts && notice.alts.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <div className="text-xs font-semibold">Conflict-free alternatives:</div>
              {notice.alts.map((alt, i) => (
                <div key={i} className="flex flex-wrap items-center justify-between gap-2 bg-white border border-rose-200 rounded-xl px-3 py-2 text-xs">
                  <span><b>{alt.machine_code}</b> {alt.implement_code ? `+ ${alt.implement_code}` : ''} + {alt.operator_name} • {formatIST(alt.planned_start)} ({alt.travel_minutes}m travel)</span>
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
                    className="px-3 py-1 rounded-full bg-[#141619] text-[#F5B700] font-bold"
                  >
                    Book Alternative
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Animated EQUIRT-style Indore Route Map & Dispatch Card */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-black/10 overflow-hidden shadow-sm flex flex-col">
          <div className="px-5 py-3.5 border-b border-black/10 flex items-center justify-between bg-[#FAF8F5]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#141619]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5B700] animate-pulse" />
              <span>Indore District Route Preview</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF9E6] border border-[#F5B700]/50 text-[11px] font-bold text-[#141619]">
              {activeReq ? `Sanwer Yard → ${activeReq.village_name}` : 'Select request'}
            </span>
          </div>
          <div className="bg-[#F3F5F8] p-4 flex-1 flex items-center justify-center min-h-[210px]">
            <svg viewBox="0 0 560 220" className="w-full h-auto max-h-[220px] rounded-2xl">
              <rect width="560" height="220" fill="#EDF1F5" rx="16" />
              <path d="M0 55 H560 M0 110 H560 M0 165 H560 M110 0 V220 M280 0 V220 M430 0 V220" stroke="#DCE3EC" strokeWidth="2" />
              <path d="M 65 170 C 145 170, 155 110, 240 110 L 365 110 C 420 110, 440 60, 495 60" fill="none" stroke="#CBD5E1" strokeWidth="9" strokeLinecap="round" />
              <path d="M 65 170 C 145 170, 155 110, 240 110 L 365 110 C 420 110, 440 60, 495 60" fill="none" stroke="#141619" strokeWidth="4" strokeDasharray="8 6" strokeLinecap="round" />
              <g transform="translate(65,170)">
                <circle r="10" fill="#141619" /><circle r="4" fill="#F5B700" />
                <rect x="-42" y="14" width="84" height="18" rx="9" fill="#141619" />
                <text x="0" y="26" textAnchor="middle" fontSize="9" fontWeight="700" fill="#FFF">SANWER YARD</text>
              </g>
              <g transform="translate(495,60)">
                <circle r="13" fill="#F5B700" opacity="0.3" /><circle r="8" fill="#10B981" /><circle r="3.5" fill="#FFF" />
                <rect x="-44" y="-30" width="88" height="18" rx="9" fill="#10B981" />
                <text x="0" y="-18" textAnchor="middle" fontSize="9" fontWeight="700" fill="#FFF">{(activeReq?.village_name || 'FARM PIN').toUpperCase()}</text>
              </g>
              <g transform="translate(260,110)">
                <circle r="18" fill="#F5B700" opacity="0.28" />
                <rect x="-17" y="-11" width="34" height="22" rx="7" fill="#141619" stroke="#F5B700" strokeWidth="2" />
                <rect x="-10" y="-3" width="12" height="5" rx="1" fill="#F5B700" />
                <rect x="4" y="-5" width="7" height="7" rx="1.5" fill="#FFF" />
              </g>
            </svg>
          </div>
          <div className="p-4 border-t border-black/10 space-y-3 bg-white">
            <div className="flex flex-wrap gap-2">
              <select value={reqId} onChange={(e) => setReqId(e.target.value)} className="flex-1 min-w-[200px] px-3 py-2 border border-black/15 rounded-xl bg-[#FAF8F5] text-xs font-semibold">
                {queue.map((q) => (
                  <option key={q.id} value={q.id}>#{q.rank} {q.farmer_name} — {q.product_name} ({q.area_acres} ac, {q.village_name})</option>
                ))}
              </select>
              <button onClick={fetchSuggestions} disabled={!reqId} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F5B700] hover:bg-[#FFC107] text-[#141619] text-xs font-bold shadow-sm">
                <Sparkles className="w-3.5 h-3.5" /> Find Best Bundles
              </button>
            </div>
            {searching && (
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FFF9E6] border border-[#F5B700]/40 text-xs font-bold text-[#141619]">
                <div className="relative w-6 h-6 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-[#F5B700]/40 radar-ring" />
                  <div className="w-2.5 h-2.5 rounded-full bg-[#141619]" />
                </div>
                Scanning machines, implements & village travel matrix...
              </div>
            )}
            {!searching && suggestions.length > 0 && (
              <div className="space-y-2">
                {suggestions.map((s, idx) => (
                  <div key={idx} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#FFF9E6] border border-[#F5B700]/40 text-xs">
                    <div>
                      <div className="font-bold text-[#141619]">{s.machine_code} {s.implement_code ? `+ ${s.implement_code}` : ''} + {s.operator_name}</div>
                      <div className="text-neutral-600">{formatIST(s.planned_start)} → {formatIST(s.planned_end)} ({s.duration_minutes}m · {s.travel_minutes}m travel)</div>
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
                      className="px-3.5 py-1.5 rounded-full bg-[#141619] text-[#F5B700] font-bold"
                    >
                      Assign Bundle
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Manual Assign & Overlap Test */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-black/10 p-5 space-y-3 shadow-sm">
          <h2 className="font-display font-bold text-base text-[#141619] flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#F5B700]" /> Manual Assign (Test Overlap Guard)
          </h2>
          <p className="text-[11px] text-neutral-500">Pick any machine/operator or click “Copy Slot” below to trigger a real PostgreSQL `23P01` 409 rejection.</p>
          <div className="space-y-2 text-xs">
            <select value={manualMachine} onChange={(e) => setManualMachine(e.target.value)} className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl">
              {machines.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.type} ({m.status})</option>)}
            </select>
            <select value={manualImpl} onChange={(e) => setManualImpl(e.target.value)} className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl">
              <option value="">None (Combine Harvester)</option>
              {meta.implements.map((im) => <option key={im.id} value={im.id}>{im.code} — {im.type}</option>)}
            </select>
            <select value={manualOp} onChange={(e) => setManualOp(e.target.value)} className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl">
              {meta.operators.map((op) => <option key={op.id} value={op.id}>{op.name} ({op.status})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="datetime-local" value={startLocal} onChange={(e) => setStartLocal(e.target.value)} className="px-2.5 py-2 bg-[#FAF8F5] border border-black/15 rounded-xl" />
              <input type="datetime-local" value={endLocal} onChange={(e) => setEndLocal(e.target.value)} className="px-2.5 py-2 bg-[#FAF8F5] border border-black/15 rounded-xl" />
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
            className="w-full py-3 rounded-full bg-[#141619] hover:bg-neutral-800 text-[#F5B700] text-xs font-bold"
          >
            Assign Manual Bundle
          </button>
        </div>
      </div>

      {/* Live Schedule Board */}
      <div className="bg-white rounded-3xl border border-black/10 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 bg-[#141619] text-[#F5B700] text-xs font-bold uppercase tracking-widest">
          Active Schedule Board ({jobs.length} jobs)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-black/10 text-neutral-500 bg-[#FAF8F5]">
              <tr>
                <th className="px-4 py-2.5 text-left">Time Window (IST)</th>
                <th className="px-4 py-2.5 text-left">Bundle</th>
                <th className="px-4 py-2.5 text-left">Farmer / Field</th>
                <th className="px-4 py-2.5 text-left">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {jobs.map((j) => (
                <tr key={j.id} className={j.status === 'AT_RISK' ? 'bg-rose-50' : 'hover:bg-[#FFF9E6]/40'}>
                  <td className="px-4 py-3 font-mono whitespace-nowrap tabular-nums">{formatIST(j.planned_start)} → {formatIST(j.planned_end)}</td>
                  <td className="px-4 py-3"><b>{j.machine_code}</b> {j.implement_code && `+ ${j.implement_code}`} · {j.operator_name}</td>
                  <td className="px-4 py-3"><b>{j.farmer_name}</b> · {j.village_name} ({j.area_acres} ac)</td>
                  <td className="px-4 py-3"><StatusBadge status={j.status} /></td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                    <button
                      onClick={() => {
                        setManualMachine(j.machine_id || '');
                        setManualImpl(j.implement_id || '');
                        setManualOp(j.operator_id || '');
                        setStartLocal(toLocalInput(new Date(j.planned_start)));
                        setEndLocal(toLocalInput(new Date(j.planned_end)));
                      }}
                      className="text-[11px] font-bold text-[#141619] underline"
                    >
                      Copy Slot
                    </button>
                    {['PLANNED', 'DISPATCHED', 'AT_RISK'].includes(j.status) && (
                      <button onClick={() => cancelJob(j.id)} className="inline-flex items-center gap-0.5 text-[11px] font-bold text-rose-700 hover:underline">
                        <XCircle className="w-3 h-3" /> Cancel
                      </button>
                    )}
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
