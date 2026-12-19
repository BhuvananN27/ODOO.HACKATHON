import { useEffect, useState } from 'react';
import { Download, Printer, AlertTriangle, CheckCircle2, Flame, Tractor, Users, ShieldAlert } from 'lucide-react';
import { api } from '../api';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const [range, setRange] = useState<'today' | 'week' | 'season'>('season');
  const [data, setData] = useState<any>(null);
  const [reconcile, setReconcile] = useState<any>(null);
  const [err, setErr] = useState('');

  async function load(r: string) {
    setErr('');
    try {
      const [d, rec] = await Promise.all([
        api(`/api/reports/dashboard?range=${r}`),
        api('/api/reports/reconcile'),
      ]);
      setData(d);
      setReconcile(rec);
    } catch (e: any) {
      setErr(e.message);
    }
  }

  useEffect(() => {
    load(range);
  }, [range]);

  function exportCSV() {
    if (!data?.machines) return;
    const header = 'Code,Name,Type,Status,EngineHours,Jobs,IncomeINR,RunningCostINR,NetINR,UtilizationPct,Breakdowns\n';
    const rows = data.machines
      .map(
        (m: any) =>
          `${m.code},"${m.name}",${m.type},${m.status},${m.engine_hours},${m.jobs_count},${(m.income_paise / 100).toFixed(2)},${(m.running_cost_paise / 100).toFixed(2)},${(m.net_paise / 100).toFixed(2)},${m.utilization_pct},${m.breakdowns_count}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dharti-fleet-pnl-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (err) return <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{err}</div>;
  if (!data) return <div className="text-sm text-stone-500 py-12 text-center">Loading owner dashboard...</div>;

  const k = data.kpis;
  const maxMachineVal = Math.max(1, ...data.machines.map((m: any) => Math.max(m.income_paise, m.running_cost_paise)));
  const maxVillageDue = Math.max(1, ...data.receivables_by_village.map((v: any) => v.total_due_paise));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Owner Dashboard</h1>
          <p className="text-xs text-stone-600 mt-0.5">
            Every rupee traces back to a meter reading, field photo, and farmer confirmation.
          </p>
        </div>
        <div className="no-print flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-stone-300 bg-white overflow-hidden">
            {(['today', 'week', 'season'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`px-3 py-1.5 text-xs font-semibold capitalize ${
                  range === r ? 'bg-[#14532d] text-white' : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {r === 'season' ? 'This Season' : r === 'week' ? 'This Week' : 'Today'}
              </button>
            ))}
          </div>
          <button onClick={exportCSV} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs font-semibold">
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Ledger Reconciliation Banner */}
      {reconcile && (
        <div className={`px-4 py-2.5 rounded-lg border flex items-center justify-between text-xs font-medium ${reconcile.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
          <div className="flex items-center gap-2">
            {reconcile.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
            <span>
              Ledger Reconciliation ({reconcile.checked} farmers checked):{' '}
              {reconcile.ok ? 'SUM(ledger) = SUM(bills) − SUM(payments) holds with zero mismatch.' : `${reconcile.mismatches.length} mismatch(es) found!`}
            </span>
          </div>
          <span className="font-mono text-[11px] opacity-80">Single Source of Truth</span>
        </div>
      )}

      {/* KPI Cards — Bold Industrial Charcoal + Yellow Hero Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-3xl bg-[#141619] text-white p-5 relative overflow-hidden shadow-lg col-span-2 md:col-span-1">
          <div className="absolute -right-6 -top-6 w-20 h-20 rounded-full bg-[#F5B700]/20" />
          <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">Billed Income</div>
          <div className="font-display font-bold text-2xl text-[#F5B700] mt-1 tabular-nums">{formatINR(k.billed_income_paise)}</div>
          <div className="text-[11px] text-neutral-400 mt-0.5">{k.total_jobs_completed} jobs completed</div>
        </div>
        <KPICard title="Cash Collected" value={formatINR(k.cash_collected_paise)} sub="Cash / UPI / Bank" icon={CheckCircle2} tone="green" />
        <KPICard title="Outstanding Dues" value={formatINR(k.outstanding_dues_paise)} sub="Across all villages" icon={AlertTriangle} tone="amber" />
        <KPICard title="Running Cost" value={formatINR(k.running_cost_paise)} sub="Diesel + Service + Operator" icon={Flame} tone="stone" />
        <KPICard title="Net Fleet Profit" value={formatINR(k.net_profit_paise)} sub={`${k.idle_machines_count} idle (indicative)`} icon={Tractor} tone={k.net_profit_paise >= 0 ? 'green' : 'red'} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MiniStat label="Open Queue Requests" value={k.open_queue_count} />
        <MiniStat label="Active Disputes" value={k.disputes_count} highlight={k.disputes_count > 0} />
        <MiniStat label="Queue Overrides" value={k.overrides_count} highlight={k.overrides_count > 0} />
        <MiniStat label="Tools Overdue / Repair" value={`${data.tool_summary.overdue} / ${data.tool_summary.in_repair}`} highlight={data.tool_summary.overdue > 0} />
      </div>

      {/* Main Charts Row */}
      <div className="grid lg:grid-cols-2 gap-5">
        {/* Per-machine P&L */}
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-sm text-stone-900">Income vs Running Cost per Machine</h2>
            <div className="flex items-center gap-3 text-[11px] text-stone-600">
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-[#14532d] inline-block" /> Income</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> Cost</span>
            </div>
          </div>
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {data.machines.map((m: any) => (
              <div key={m.machine_id} className="text-xs">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold font-mono text-stone-900 w-7">{m.code}</span>
                    <span className="text-stone-600 truncate max-w-[160px]">{m.name}</span>
                    {m.idle_flag && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-stone-100 text-stone-600">IDLE</span>}
                  </div>
                  <span className={`font-semibold font-mono ${m.net_paise >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {m.net_paise >= 0 ? '+' : ''}{formatINR(m.net_paise)}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#14532d] rounded-full" style={{ width: `${(m.income_paise / maxMachineVal) * 100}%` }} />
                  </div>
                  <div className="h-1.5 bg-stone-100 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full" style={{ width: `${(m.running_cost_paise / maxMachineVal) * 100}%` }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Receivables by Village with Aging */}
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <h2 className="font-bold text-sm text-stone-900 mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-600" />
            Receivables by Village & Aging Buckets
          </h2>
          {data.receivables_by_village.length === 0 ? (
            <div className="text-xs text-stone-500 py-8 text-center">No open village receivables.</div>
          ) : (
            <div className="space-y-3">
              {data.receivables_by_village.map((v: any) => (
                <div key={v.village_name} className="text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="font-semibold text-stone-900">{v.village_name} <span className="text-stone-400 font-normal">({v.farmers_count} farmers)</span></span>
                    <span className="font-bold font-mono text-stone-900">{formatINR(v.total_due_paise)}</span>
                  </div>
                  <div className="h-2.5 bg-stone-100 rounded-full overflow-hidden flex">
                    <div className="bg-emerald-500 h-full" title={`0-30d: ${formatINR(v.bucket_0_30)}`} style={{ width: `${(v.bucket_0_30 / maxVillageDue) * 100}%` }} />
                    <div className="bg-amber-400 h-full" title={`31-60d: ${formatINR(v.bucket_31_60)}`} style={{ width: `${(v.bucket_31_60 / maxVillageDue) * 100}%` }} />
                    <div className="bg-orange-500 h-full" title={`61-90d: ${formatINR(v.bucket_61_90)}`} style={{ width: `${(v.bucket_61_90 / maxVillageDue) * 100}%` }} />
                    <div className="bg-red-600 h-full" title={`90+d: ${formatINR(v.bucket_90_plus)}`} style={{ width: `${(v.bucket_90_plus / maxVillageDue) * 100}%` }} />
                  </div>
                  <div className="flex gap-3 text-[10px] text-stone-500 mt-1">
                    <span>0-30d: {formatINR(v.bucket_0_30)}</span>
                    <span>31-60d: {formatINR(v.bucket_31_60)}</span>
                    <span>61-90d: {formatINR(v.bucket_61_90)}</span>
                    <span>90+: {formatINR(v.bucket_90_plus)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid lg:grid-cols-3 gap-5">
        {/* Service Alerts & Diesel Anomaly */}
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <h2 className="font-bold text-sm text-stone-900 mb-3">Service & Diesel Alerts</h2>
          <div className="space-y-2 mb-4">
            {data.service_alerts.length === 0 ? (
              <div className="text-xs text-stone-500">All machines within service intervals.</div>
            ) : (
              data.service_alerts.map((s: any) => (
                <div key={s.machine_id} className="flex items-center justify-between p-2 rounded-lg bg-amber-50 border border-amber-200 text-xs">
                  <div>
                    <span className="font-bold">{s.code}</span> — {s.engine_hours}/{s.next_service_hours} h
                  </div>
                  <StatusBadge status={s.status} />
                </div>
              ))
            )}
          </div>
          <div className="border-t border-stone-100 pt-3">
            <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide mb-2">Diesel Efficiency</div>
            <div className="space-y-1.5">
              {data.diesel_efficiency.map((d: any) => (
                <div key={d.machine_code} className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold">{d.machine_code}</span>
                  <span>{d.litres} L ({d.litres_per_job} L/job)</span>
                  {d.anomaly_flag ? (
                    <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">HIGH</span>
                  ) : (
                    <span className="text-emerald-700 text-[10px] font-semibold">OK</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Queue Override Audit */}
        <div className="bg-white rounded-xl border border-stone-200 p-5">
          <h2 className="font-bold text-sm text-stone-900 mb-3 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-orange-600" />
            Queue Override Audit
          </h2>
          {data.overrides.length === 0 ? (
            <div className="text-xs text-stone-500 py-4">No manual queue overrides recorded. Queue is strictly FIFO + urgency.</div>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {data.overrides.map((ov: any, idx: number) => (
                <div key={idx} className="p-2.5 rounded-lg bg-orange-50 border border-orange-200 text-xs">
                  <div className="flex justify-between font-semibold text-stone-900">
                    <span>{ov.farmer_name}</span>
                    <span className="text-[10px] text-orange-800">#{ov.old_rank ?? '?'} → #{ov.new_rank ?? '?'}</span>
                  </div>
                  <div className="text-stone-700 mt-0.5">"{ov.reason}"</div>
                  <div className="text-[10px] text-stone-500 mt-1">{ov.by_user} • {formatIST(ov.at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* EMIs, Subsidy & Reaper Conversion */}
        <div className="bg-white rounded-xl border border-stone-200 p-5 space-y-4">
          <div>
            <h2 className="font-bold text-sm text-stone-900 mb-2">Upcoming Loan EMIs</h2>
            <div className="space-y-1.5">
              {data.upcoming_emis.slice(0, 4).map((e: any, i: number) => (
                <div key={i} className="flex justify-between text-xs p-2 rounded bg-stone-50 border border-stone-100">
                  <span><b>{e.machine_code}</b> • {e.due_date}</span>
                  <span className="font-mono font-semibold">{formatINR(e.amount_paise)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="border-t border-stone-100 pt-3">
            <h3 className="font-bold text-xs text-stone-700 uppercase tracking-wide mb-2">Subsidy Tracker (40%)</h3>
            {data.subsidies.map((s: any, i: number) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <span><b>{s.machine_code}</b> • {formatINR(s.claimed_amount_paise)}</span>
                <StatusBadge status={s.claim_stage} />
              </div>
            ))}
          </div>
          <div className="border-t border-stone-100 pt-3">
            <h3 className="font-bold text-xs text-stone-700 uppercase tracking-wide mb-1">Straw Reaper Follow-up</h3>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded bg-amber-50"><div className="font-bold text-base">{data.reaper_conversion.suggested}</div><div className="text-[10px]">Suggested</div></div>
              <div className="p-2 rounded bg-emerald-50"><div className="font-bold text-base">{data.reaper_conversion.converted}</div><div className="text-[10px]">Converted</div></div>
              <div className="p-2 rounded bg-stone-100"><div className="font-bold text-base">{data.reaper_conversion.expired}</div><div className="text-[10px]">Expired</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KPICard({ title, value, sub, icon: Icon, tone }: { title: string; value: string; sub: string; icon: any; tone: string }) {
  const cls =
    tone === 'amber'
      ? 'border-amber-200 bg-amber-50/40'
      : tone === 'red'
      ? 'border-red-200 bg-red-50/40'
      : tone === 'green'
      ? 'border-emerald-200 bg-emerald-50/30'
      : 'border-stone-200 bg-white';
  return (
    <div className={`rounded-xl border p-4 ${cls}`}>
      <div className="flex items-center justify-between text-xs font-semibold text-stone-600">
        <span>{title}</span>
        <Icon className="w-4 h-4 text-[#14532d]" />
      </div>
      <div className="text-xl font-extrabold text-stone-900 mt-1 font-mono tracking-tight">{value}</div>
      <div className="text-[11px] text-stone-500 mt-0.5">{sub}</div>
    </div>
  );
}

function MiniStat({ label, value, highlight }: { label: string; value: any; highlight?: boolean }) {
  return (
    <div className={`rounded-lg border px-3.5 py-2.5 flex items-center justify-between ${highlight ? 'bg-amber-50 border-amber-300' : 'bg-white border-stone-200'}`}>
      <span className="text-xs font-medium text-stone-600">{label}</span>
      <span className={`text-base font-extrabold font-mono ${highlight ? 'text-amber-900' : 'text-stone-900'}`}>{value}</span>
    </div>
  );
}
