import { useEffect, useState } from 'react';
import { AlertTriangle, Wrench, Fuel, Sprout } from 'lucide-react';
import { api } from '../api';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';

export function FleetPage() {
  const [machines, setMachines] = useState<any[]>([]);
  const [breakdowns, setBreakdowns] = useState<any[]>([]);
  const [spares, setSpares] = useState<any[]>([]);
  const [followups, setFollowups] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  const [bdTarget, setBdTarget] = useState<any>(null);
  const [bdDesc, setBdDesc] = useState('');
  const [svcTarget, setSvcTarget] = useState<any>(null);
  const [svcWork, setSvcWork] = useState('250h engine oil, oil filter & belt check');
  const [svcParts, setSvcParts] = useState('Oil Filter x1');
  const [svcCost, setSvcCost] = useState('3500');
  const [dieselTarget, setDieselTarget] = useState<any>(null);
  const [dieselLitres, setDieselLitres] = useState('20');

  async function load() {
    const [m, b, sp, f] = await Promise.all([
      api('/api/machines'),
      api('/api/breakdowns'),
      api('/api/spares'),
      api('/api/followups'),
    ]);
    setMachines(m.machines || []);
    setBreakdowns(b.breakdowns || []);
    setSpares(sp.spares || []);
    setFollowups(f.followups || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function reportBreakdown() {
    const res = await api(`/api/machines/${bdTarget.id}/breakdown`, {
      method: 'POST',
      body: JSON.stringify({ description: bdDesc }),
    });
    setBdTarget(null);
    setBdDesc('');
    setMsg(`Machine ${res.machine_code} marked BROKEN. ${res.affected_job_ids.length} upcoming job(s) flagged AT_RISK; ${res.notifications_sent} notification(s) sent.`);
    load();
  }

  async function logService() {
    await api(`/api/machines/${svcTarget.id}/service`, {
      method: 'POST',
      body: JSON.stringify({
        engine_hours: svcTarget.engine_hours,
        work_done: svcWork,
        parts_used: svcParts,
        cost_paise: Math.round(Number(svcCost) * 100),
      }),
    });
    setSvcTarget(null);
    setMsg(`Service logged for ${svcTarget.code}. Status reset to AVAILABLE and next service interval updated.`);
    load();
  }

  async function logDiesel() {
    await api(`/api/machines/${dieselTarget.id}/diesel`, {
      method: 'POST',
      body: JSON.stringify({
        litres: Number(dieselLitres),
        amount_paise: Math.round(Number(dieselLitres) * 9500),
        note: 'Field diesel refill',
      }),
    });
    setDieselTarget(null);
    setMsg(`Logged ${dieselLitres} L diesel for ${dieselTarget.code}.`);
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Fleet, Mechanic & Maintenance</h1>
        <p className="text-xs text-stone-600 mt-0.5">Usage-driven service tracking by engine hours, instant breakdown → AT_RISK flow, diesel logs & post-harvest Straw Reaper follow-ups.</p>
      </div>

      {msg && <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-950">{msg}</div>}

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
        {machines.map((m) => {
          const pct = Math.min(100, Math.max(0, (m.engine_hours / m.next_service_hours) * 100));
          return (
            <div key={m.id} className={`bg-white rounded-xl border p-4 space-y-3 ${m.status === 'BROKEN' ? 'border-red-300 bg-red-50/40' : m.status === 'SERVICE_DUE' ? 'border-amber-300 bg-amber-50/30' : 'border-stone-200'}`}>
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-bold text-sm text-stone-900">{m.code} • {m.name}</div>
                  <div className="text-[11px] text-stone-500">{m.reg_no} • {m.home_village}</div>
                </div>
                <StatusBadge status={m.status} />
              </div>
              <div className="text-xs">
                <div className="flex justify-between mb-1">
                  <span>Engine Hours</span>
                  <span className="font-mono font-semibold">{m.engine_hours} / {m.next_service_hours} h</span>
                </div>
                <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                  <div className={`h-full rounded-full ${pct >= 90 ? 'bg-amber-500' : 'bg-[#14532d]'}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="flex justify-between text-[10px] text-stone-500 mt-1">
                  <span>Diesel: {m.diesel_litres} L</span>
                  <span>Breakdowns: {m.breakdowns_count}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button onClick={() => setBdTarget(m)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-100 hover:bg-red-200 text-red-900 text-[11px] font-semibold">
                  <AlertTriangle className="w-3 h-3" /> Breakdown
                </button>
                <button onClick={() => setSvcTarget(m)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[11px] font-semibold">
                  <Wrench className="w-3 h-3" /> Log Service
                </button>
                <button onClick={() => setDieselTarget(m)} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-semibold">
                  <Fuel className="w-3 h-3" /> Diesel
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Follow-ups, Breakdowns, Spares */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <h2 className="font-bold text-sm text-stone-900 mb-3 flex items-center gap-2">
            <Sprout className="w-4 h-4 text-[#14532d]" /> Straw Reaper Follow-ups
          </h2>
          {followups.length === 0 ? (
            <div className="text-xs text-stone-500">No post-harvest suggestions yet.</div>
          ) : (
            <div className="space-y-2 text-xs">
              {followups.map((f) => (
                <div key={f.id} className="p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200 space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>{f.farmer_name}</span>
                    <StatusBadge status={f.status} />
                  </div>
                  <div className="text-stone-600">{f.field_label} ({f.area_acres} ac) • {f.village_name}</div>
                  <div className="text-[11px] text-emerald-900">{f.reason}</div>
                  {f.status === 'SUGGESTED' && (
                    <button
                      onClick={async () => {
                        await api(`/api/followups/${f.id}/convert`, { method: 'POST' });
                        setMsg('Straw Reaper follow-up converted into a queued booking request!');
                        load();
                      }}
                      className="mt-1 px-2.5 py-1 rounded bg-[#14532d] text-white font-semibold text-[11px]"
                    >
                      Convert to Booking
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <h2 className="font-bold text-sm text-stone-900 mb-3">Breakdown Log</h2>
          {breakdowns.length === 0 ? (
            <div className="text-xs text-stone-500">No breakdowns reported.</div>
          ) : (
            <div className="space-y-2 text-xs">
              {breakdowns.map((b) => (
                <div key={b.id} className="p-2.5 rounded-lg border border-stone-200 bg-stone-50">
                  <div className="flex justify-between font-semibold">
                    <span>{b.machine_code} — {b.status}</span>
                    <span className="text-[10px] text-stone-500">{formatIST(b.reported_at)}</span>
                  </div>
                  <div className="text-stone-700 mt-0.5">{b.description}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-stone-200 p-4">
          <h2 className="font-bold text-sm text-stone-900 mb-3">Spare Parts Stock</h2>
          <div className="space-y-1.5 text-xs">
            {spares.map((s) => (
              <div key={s.id} className={`flex justify-between items-center p-2 rounded border ${s.low_stock ? 'bg-red-50 border-red-200' : 'border-stone-100'}`}>
                <div>
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-[10px] text-stone-500">{s.compatible_with} • {formatINR(s.unit_cost_paise)}/pc</div>
                </div>
                <div className="text-right font-mono">
                  <span className={`font-bold ${s.low_stock ? 'text-red-700' : 'text-emerald-700'}`}>{s.stock}</span>
                  <span className="text-stone-400">/{s.min_stock}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal open={!!bdTarget} title={`Report Breakdown — ${bdTarget?.code}`} subtitle="Immediately sets machine BROKEN, flags future jobs AT_RISK, and alerts mechanic + farmers" onClose={() => setBdTarget(null)}>
        <div className="space-y-3 text-sm">
          <textarea value={bdDesc} onChange={(e) => setBdDesc(e.target.value)} rows={3} placeholder="Describe breakdown (e.g., Clutch plate failed in wet field)" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setBdTarget(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={reportBreakdown} className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold">Report Breakdown</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!svcTarget} title={`Log Service — ${svcTarget?.code}`} onClose={() => setSvcTarget(null)}>
        <div className="space-y-3 text-sm">
          <input value={svcWork} onChange={(e) => setSvcWork(e.target.value)} placeholder="Work done" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <input value={svcParts} onChange={(e) => setSvcParts(e.target.value)} placeholder="Parts used" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <input type="number" value={svcCost} onChange={(e) => setSvcCost(e.target.value)} placeholder="Cost ₹" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="flex justify-end gap-2">
            <button onClick={() => setSvcTarget(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={logService} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Save Service & Mark Available</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!dieselTarget} title={`Log Diesel — ${dieselTarget?.code}`} onClose={() => setDieselTarget(null)}>
        <div className="space-y-3 text-sm">
          <input type="number" value={dieselLitres} onChange={(e) => setDieselLitres(e.target.value)} placeholder="Litres filled" className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          <div className="text-xs text-stone-500">Estimated cost @ ₹95/L: {formatINR(Number(dieselLitres) * 9500)}</div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setDieselTarget(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={logDiesel} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Save Diesel Log</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
