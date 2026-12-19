import { useEffect, useState } from 'react';
import { ArrowUpRight, AlertTriangle, ArrowDownLeft } from 'lucide-react';
import { api } from '../api';
import { formatINR, formatIST } from '../components/Money';
import { StatusBadge } from '../components/StatusBadge';
import { Drawer } from '../components/Drawer';
import { Modal } from '../components/Modal';
import { AgriSVG, pickAgriSVG } from '../components/AgriSVGs';
import { useToast } from '../components/Toast';

export function ToolsPage() {
  const toast = useToast();
  const [tools, setTools] = useState<any[]>([]);
  const [rentals, setRentals] = useState<any[]>([]);
  const [farmers, setFarmers] = useState<any[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'BATTERY_SPRAYER' | 'WATER_PUMP'>('ALL');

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
    try {
      await api(`/api/tools/${outTool.id}/checkout`, {
        method: 'POST',
        body: JSON.stringify({
          farmer_id: farmerId,
          days: Number(days),
          condition_out: 'GOOD',
          rental_paid_upfront: paidUpfront,
        }),
      });
      toast(`Tool ${outTool.tag} checked out with ₹1,000 refundable deposit.`, 'success');
      setOutTool(null);
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  }

  async function submitCheckin() {
    try {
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
      toast('Deposit settlement statement calculated!', 'success');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  }

  const shownTools = filter === 'ALL' ? tools : tools.filter((t) => t.type === filter);
  const overdueCount = rentals.filter((r) => r.is_overdue).length;
  const availableCount = tools.filter((t) => t.status === 'AVAILABLE').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-widest text-neutral-500">Store Inventory</span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141619]">Small Tools Rental & Deposits</h1>
          <p className="text-xs text-neutral-500 mt-0.5">₹300/day + ₹1,000 refundable deposit • Late fees & damage transparently settled.</p>
        </div>
        <div className="flex gap-2 text-xs font-bold">
          <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">{availableCount} Available</span>
          <span className="px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-800">{overdueCount} Overdue</span>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2">
        {([['ALL', 'All Tools'], ['BATTERY_SPRAYER', 'Battery Sprayers'], ['WATER_PUMP', 'Water Pumps']] as const).map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
              filter === k ? 'bg-[#141619] text-[#F5B700] border-[#141619]' : 'bg-white text-neutral-600 border-black/10 hover:bg-[#FFF9E6]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {/* EQUIRT-Style Marketplace Card Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {shownTools.map((t) => (
          <div
            key={t.id}
            onClick={() => t.status === 'AVAILABLE' && setOutTool(t)}
            className={`group rounded-3xl bg-white border border-black/10 p-3.5 flex flex-col justify-between transition-all ${
              t.status === 'AVAILABLE' ? 'cursor-pointer hover:bg-[#FFF9E6] hover:shadow-lg hover:-translate-y-0.5' : 'opacity-80'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono font-bold text-[11px] text-[#141619]">{t.tag}</span>
                <StatusBadge status={t.is_overdue ? 'OVERDUE' : t.status} />
              </div>
              <div className="h-24 flex items-center justify-center p-2 group-hover:scale-105 transition-transform">
                <AgriSVG kind={pickAgriSVG(t.type)} />
              </div>
            </div>
            <div className="pt-2 border-t border-black/5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display font-bold text-xs text-[#141619] truncate">{t.name}</div>
                <div className="text-[11px] font-bold text-neutral-700 tabular-nums">{formatINR(t.daily_rate_paise)}/day</div>
              </div>
              {t.status === 'AVAILABLE' && (
                <span className="w-7 h-7 rounded-full bg-[#141619] text-[#F5B700] flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Overdue & Issued Ledger Table */}
      <div className="bg-white rounded-3xl border border-black/10 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 bg-[#141619] text-[#F5B700] text-xs font-bold uppercase tracking-widest">
          Who Has Which Tool & Overdue Board
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#FAF8F5] border-b border-black/10 text-neutral-500">
              <tr>
                <th className="px-4 py-2.5 text-left">Tool</th>
                <th className="px-4 py-2.5 text-left">Farmer</th>
                <th className="px-4 py-2.5 text-left">Due (IST)</th>
                <th className="px-4 py-2.5 text-right">Deposit</th>
                <th className="px-4 py-2.5 text-left">Status</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {rentals.map((r) => (
                <tr key={r.id} className={r.is_overdue ? 'bg-rose-50/50' : ''}>
                  <td className="px-4 py-3 font-bold text-[#141619]">{r.tool_tag} • {r.tool_name}</td>
                  <td className="px-4 py-3">{r.farmer_name} <span className="text-neutral-500">({r.village_name})</span></td>
                  <td className="px-4 py-3 font-mono tabular-nums">{formatIST(r.due_at)}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatINR(r.deposit_paise)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.is_overdue ? 'OVERDUE' : r.status} />
                    {r.damage_note && (
                      <div className="text-[10px] text-rose-700 mt-0.5 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" /> {r.damage_note}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {r.status !== 'SETTLED' ? (
                      <button
                        onClick={() => {
                          setInRental(r);
                          setCondIn(r.damage_note ? 'CRACKED' : 'GOOD');
                          setDamageCost(r.damage_note ? '500' : '0');
                          setDamageNote(r.damage_note || '');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#141619] text-[#F5B700] font-bold text-[11px]"
                      >
                        <ArrowDownLeft className="w-3 h-3" /> Settle
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] font-bold text-neutral-600 tabular-nums">
                        {r.settlement_amount_paise >= 0 ? `Refund ${formatINR(r.settlement_amount_paise)}` : `Due ${formatINR(-r.settlement_amount_paise)}`}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* EQUIRT Slide-over Checkout Drawer */}
      <Drawer
        open={!!outTool}
        title={outTool ? outTool.name : ''}
        subtitle={outTool ? `${outTool.tag} • ₹300/day + ₹1,000 deposit` : ''}
        onClose={() => setOutTool(null)}
        footer={
          outTool && (
            <div className="space-y-3">
              <div className="flex justify-between items-baseline">
                <span className="text-xs font-semibold text-neutral-500">Deposit ₹1,000 + {days}D rental</span>
                <span className="font-display font-bold text-2xl tabular-nums">
                  {formatINR(100000 + (paidUpfront ? days * outTool.daily_rate_paise : 0))}
                </span>
              </div>
              <button onClick={submitCheckout} className="w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#FFC107] text-[#141619] font-bold text-sm shadow-md">
                Confirm Check-Out & Collect Deposit
              </button>
            </div>
          )
        }
      >
        {outTool && (
          <>
            <div className="rounded-3xl bg-[#FFF9E6] border border-[#F5B700]/40 p-6 flex items-center justify-center h-44">
              <AgriSVG kind={pickAgriSVG(outTool.type)} className="w-44 h-full" />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1.5">Assign to Farmer</label>
              <select value={farmerId} onChange={(e) => setFarmerId(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5] border border-black/15 text-sm">
                {farmers.map((f) => <option key={f.id} value={f.id}>{f.name} — {f.village_name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-2">Rental Duration</label>
              <div className="grid grid-cols-6 gap-2">
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    onClick={() => setDays(d)}
                    className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                      days === d ? 'border-[#F5B700] bg-[#FFF9E6] text-[#141619] ring-2 ring-[#F5B700]/40' : 'border-black/10 bg-white text-neutral-600'
                    }`}
                  >
                    {d}D
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#FAF8F5] border border-black/10 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={paidUpfront} onChange={(e) => setPaidUpfront(e.target.checked)} className="w-4 h-4 accent-[#141619]" />
              Base rental ({formatINR(days * outTool.daily_rate_paise)}) paid upfront at checkout
            </label>
          </>
        )}
      </Drawer>

      <Modal open={!!inRental} title={`Check-in & Settle — ${inRental?.tool_tag}`} onClose={() => setInRental(null)}>
        <div className="space-y-3 text-sm">
          <select value={condIn} onChange={(e) => setCondIn(e.target.value)} className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl">
            <option value="GOOD">GOOD</option>
            <option value="WORN">WORN</option>
            <option value="CRACKED">CRACKED (mark IN_REPAIR)</option>
            <option value="DAMAGED">DAMAGED (mark IN_REPAIR)</option>
          </select>
          <input type="number" value={damageCost} onChange={(e) => setDamageCost(e.target.value)} placeholder="Damage Deduction (₹)" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl tabular-nums" />
          <input value={damageNote} onChange={(e) => setDamageNote(e.target.value)} placeholder="Damage note" className="w-full px-3 py-2.5 bg-[#FAF8F5] border border-black/15 rounded-xl" />
          <button onClick={submitCheckin} className="w-full py-3 rounded-full bg-[#141619] text-[#F5B700] font-bold text-sm">
            Calculate Settlement Statement
          </button>
        </div>
      </Modal>

      <Modal open={!!settlement} title="Deposit Settlement Statement" onClose={() => setSettlement(null)}>
        {settlement && (
          <div className="space-y-3 text-sm">
            <div className="text-xs text-neutral-500">{settlement.tool_tag} • {settlement.farmer_name}</div>
            <div className="border border-black/10 rounded-2xl divide-y divide-black/5">
              {settlement.lines.map((l: any, i: number) => (
                <div key={i} className="flex justify-between px-4 py-2.5 text-xs">
                  <span>{l.description}</span>
                  <span className={`font-mono font-bold tabular-nums ${l.amount_paise < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {l.amount_paise < 0 ? '−' : ''}{formatINR(Math.abs(l.amount_paise))}
                  </span>
                </div>
              ))}
            </div>
            <div className={`p-4 rounded-2xl flex justify-between font-display font-bold ${settlement.amount_due_from_farmer_paise > 0 ? 'bg-rose-50 text-rose-900' : 'bg-[#141619] text-[#F5B700]'}`}>
              <span>{settlement.amount_due_from_farmer_paise > 0 ? 'Extra Due Added to Ledger' : 'Refund to Farmer'}</span>
              <span className="tabular-nums">{formatINR(settlement.amount_due_from_farmer_paise > 0 ? settlement.amount_due_from_farmer_paise : settlement.refund_to_farmer_paise)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
