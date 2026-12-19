import { useEffect, useState } from 'react';
import { Wrench, AlertTriangle, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { api } from '../api';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';

export function ToolsPage() {
  const [tools, setTools] = useState<any[]>([]);
  const [rentals, setRentals] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [msg, setMsg] = useState('');

  const [outTool, setOutTool] = useState<any>(null);
  const [farmerId, setFarmerId] = useState('');
  const [days, setDays] = useState(2);
  const [paidUpfront, setPaidUpfront] = useState(true);

  const [inRental, setInRental] = useState<any>(null);
  const [condIn, setCondIn] = useState('GOOD');
  const [damageCost, setDamageCost] = useState('0');
  const [damageNote, setDamageNote] = useState('');
  const [settlement, setSettlement] = useState<any>(null);

  async function load() {
    const [t, r, f] = await Promise.all([api('/api/tools'), api('/api/tool-rentals'), api('/api/farmers')]);
    setTools(t.tools || []);
    setRentals(r.rentals || []);
    setFarmers(f.farmers || []);
    if (!farmerId && f.farmers?.length) setFarmerId(f.farmers[0].id);
  }

  useEffect(() => {
    load();
  }, []);

  async function submitCheckout() {
    await api(`/api/tools/${outTool.id}/checkout`, {
      method: 'POST',
      body: JSON.stringify({
        farmer_id: farmerId,
        days: Number(days),
        condition_out: 'GOOD',
        rental_paid_upfront: paidUpfront,
      }),
    });
    setOutTool(null);
    setMsg(`Tool ${outTool.tag} checked out with ₹1,000 refundable deposit.`);
    load();
  }

  async function submitCheckin() {
    const res = await api(`/api/tool-rentals/${inRental.id}/checkin`, {
      method: 'POST',
      body: JSON.stringify({
        condition_in: condIn,
        damage_cost_paise: Math.round(Number(damageCost) * 100),
        damage_note: damageNote,
      }),
    });
    setInRental(null);
    setSettlement(res.settlement);
    load();
  }

  const overdueCount = rentals.filter((r) => r.is_overdue).length;
  const availableCount = tools.filter((t) => t.status === 'AVAILABLE').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Small Tools Rental & Deposit Ledger</h1>
          <p className="text-xs text-stone-600 mt-0.5">₹300/day + ₹1,000 refundable deposit • Late days & damage deducted transparently at check-in.</p>
        </div>
        <div className="flex gap-2 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">{availableCount} Available</span>
          <span className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200 text-red-900">{overdueCount} Overdue</span>
        </div>
      </div>

      {msg && <div className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900">{msg}</div>}

      {/* Active / Overdue Rentals */}
      <div className="bg-white rounded-xl border border-stone-200 overflow-hidden">
        <div className="px-5 py-3 bg-[#f3efe6] border-b border-stone-200 text-xs font-bold uppercase tracking-wider text-stone-700">
          Who Has Which Tool & Overdue Board
        </div>
        <table className="w-full text-xs">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-500">
            <tr>
              <th className="px-4 py-2.5 text-left">Tool</th>
              <th className="px-4 py-2.5 text-left">Farmer</th>
              <th className="px-4 py-2.5 text-left">Due (IST)</th>
              <th className="px-4 py-2.5 text-right">Deposit</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rentals.map((r) => (
              <tr key={r.id} className={r.is_overdue ? 'bg-red-50/50' : ''}>
                <td className="px-4 py-2.5 font-semibold">{r.tool_tag} • {r.tool_name}</td>
                <td className="px-4 py-2.5">{r.farmer_name} <span className="text-stone-500">({r.village_name})</span></td>
                <td className="px-4 py-2.5 font-mono">{formatIST(r.due_at)}</td>
                <td className="px-4 py-2.5 text-right font-mono">{formatINR(r.deposit_paise)}</td>
                <td className="px-4 py-2.5">
                  <StatusBadge status={r.is_overdue ? 'OVERDUE' : r.status} />
                  {r.damage_note && <div className="text-[10px] text-red-700 mt-0.5 flex items-center gap-1"><AlertTriangle className="w-3 h-3" />{r.damage_note}</div>}
                </td>
                <td className="px-4 py-2.5 text-right">
                  {r.status !== 'SETTLED' ? (
                    <button
                      onClick={() => {
                        setInRental(r);
                        setCondIn(r.damage_note ? 'CRACKED' : 'GOOD');
                        setDamageCost(r.damage_note ? '500' : '0');
                        setDamageNote(r.damage_note || '');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#14532d] text-white font-semibold text-[11px]"
                    >
                      <ArrowDownLeft className="w-3 h-3" /> Check-in & Settle
                    </button>
                  ) : (
                    <span className="font-mono text-[11px] font-semibold text-stone-600">
                      {r.settlement_amount_paise >= 0 ? `Refund ${formatINR(r.settlement_amount_paise)}` : `Due ${formatINR(-r.settlement_amount_paise)}`}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Inventory */}
      <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {tools.map((t) => (
          <div key={t.id} className="bg-white rounded-xl border border-stone-200 p-3.5 flex flex-col justify-between gap-2">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-xs text-[#14532d]">{t.tag}</span>
                <StatusBadge status={t.is_overdue ? 'OVERDUE' : t.status} />
              </div>
              <div className="font-semibold text-xs text-stone-900 mt-1 flex items-center gap-1">
                <Wrench className="w-3 h-3 text-stone-400" /> {t.name}
              </div>
              <div className="text-[11px] text-stone-500 mt-0.5">{formatINR(t.daily_rate_paise)}/day • Dep {formatINR(t.deposit_paise)}</div>
            </div>
            {t.status === 'AVAILABLE' && (
              <button
                onClick={() => setOutTool(t)}
                className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-[#14532d] text-[#14532d] hover:bg-emerald-50 text-[11px] font-semibold"
              >
                <ArrowUpRight className="w-3 h-3" /> Check Out
              </button>
            )}
          </div>
        ))}
      </div>

      <Modal open={!!outTool} title={`Check Out ${outTool?.tag}`} subtitle="Collect ₹1,000 refundable deposit" onClose={() => setOutTool(null)}>
        <div className="space-y-3 text-sm">
          <select value={farmerId} onChange={(e) => setFarmerId(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
            {farmers.map((f) => <option key={f.id} value={f.id}>{f.name} — {f.village_name}</option>)}
          </select>
          <input type="number" min={1} value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-full px-3 py-2 border border-stone-300 rounded-lg" placeholder="Days" />
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={paidUpfront} onChange={(e) => setPaidUpfront(e.target.checked)} />
            Base rental ({formatINR(days * 30000)}) paid upfront at checkout
          </label>
          <div className="flex justify-end gap-2">
            <button onClick={() => setOutTool(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={submitCheckout} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Issue Tool (₹1,000 Dep)</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!inRental} title={`Check-in & Deposit Settlement — ${inRental?.tool_tag}`} onClose={() => setInRental(null)}>
        <div className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Return Condition</label>
            <select value={condIn} onChange={(e) => setCondIn(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg">
              <option value="GOOD">GOOD</option>
              <option value="WORN">WORN</option>
              <option value="CRACKED">CRACKED (mark IN_REPAIR)</option>
              <option value="DAMAGED">DAMAGED (mark IN_REPAIR)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Damage Deduction (₹)</label>
            <input type="number" value={damageCost} onChange={(e) => setDamageCost(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Damage Note</label>
            <input value={damageNote} onChange={(e) => setDamageNote(e.target.value)} className="w-full px-3 py-2 border border-stone-300 rounded-lg" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setInRental(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button onClick={submitCheckin} className="px-4 py-2 rounded-lg bg-[#14532d] text-white text-xs font-semibold">Calculate Settlement</button>
          </div>
        </div>
      </Modal>

      <Modal open={!!settlement} title="Deposit Settlement Statement" onClose={() => setSettlement(null)}>
        {settlement && (
          <div className="space-y-3 text-sm font-mono">
            <div className="text-xs font-sans text-stone-600">{settlement.tool_tag} • {settlement.farmer_name}</div>
            <div className="border border-stone-200 rounded-lg divide-y divide-stone-100">
              {settlement.lines.map((l: any, i: number) => (
                <div key={i} className="flex justify-between px-3 py-2 text-xs">
                  <span className="font-sans">{l.description}</span>
                  <span className={l.amount_paise < 0 ? 'text-red-700' : 'text-emerald-700'}>
                    {l.amount_paise < 0 ? '−' : ''}{formatINR(Math.abs(l.amount_paise))}
                  </span>
                </div>
              ))}
            </div>
            <div className={`p-3 rounded-lg flex justify-between font-bold ${settlement.refund_to_farmer_paise >= 0 && settlement.amount_due_from_farmer_paise === 0 ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>
              <span className="font-sans">{settlement.amount_due_from_farmer_paise > 0 ? 'Extra Due Added to Ledger' : 'Refund to Farmer'}</span>
              <span>{formatINR(settlement.amount_due_from_farmer_paise > 0 ? settlement.amount_due_from_farmer_paise : settlement.refund_to_farmer_paise)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
