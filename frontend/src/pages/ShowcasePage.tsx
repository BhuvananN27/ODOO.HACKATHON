import { useEffect, useState } from 'react';
import { ArrowUpRight, Navigation, ShieldCheck, CheckCircle2, CloudRain, Wheat, SprayCan, Tractor } from 'lucide-react';
import { api } from '../api';
import { AgriSVG, pickAgriSVG } from '../components/AgriSVGs';
import { formatINR } from '../components/Money';
import type { NavPage } from '../components/Layout';
import type { MetaData } from '../types';

export function ShowcasePage({ meta, onNavigate }: { meta: MetaData; onNavigate: (p: NavPage) => void }) {
  const [dash, setDash] = useState<any>(null);
  const [machines, setMachines] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      api('/api/reports/dashboard?range=season').catch(() => null),
      api('/api/machines').catch(() => ({ machines: [] })),
    ]).then(([d, m]) => {
      setDash(d);
      setMachines(m?.machines || []);
    });
  }, []);

  const availCount = machines.filter((m) => m.status === 'AVAILABLE').length;

  return (
    <div className="space-y-10">
      {/* Split Industrial Hero */}
      <div className="blueprint-grid rounded-3xl border border-black/10 overflow-hidden p-6 sm:p-10 lg:p-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FFF9E6] border border-[#F5B700]/60 text-[11px] font-bold uppercase tracking-wider text-[#141619]">
              <span className="w-2 h-2 rounded-full bg-[#F5B700]" />
              On-Demand Agri Fleet & Fair Dispatch
            </div>

            <h1 className="font-display font-bold text-4xl sm:text-5xl leading-[1.03] tracking-tight text-[#141619] uppercase">
              Smart Farm Rentals{' '}
              <span className="text-[#F5B700] bg-[#141619] px-2.5 inline-block -rotate-1 rounded-lg">For Every</span>{' '}
              Harvest
            </h1>

            <p className="text-neutral-600 text-sm sm:text-base max-w-xl leading-relaxed">
              Manage tractors, seed drills, combine harvesters, straw reapers, and small tools across 40 Indore villages — with atomic conflict-free bundles, OTP farmer proof, and 0% GST agricultural billing.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate('schedule')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#141619] text-white font-bold text-sm hover:bg-neutral-800 active:scale-95 transition-all shadow-lg shadow-black/15"
              >
                <span>Open Dispatch Board</span>
                <ArrowUpRight className="w-4 h-4 text-[#F5B700]" />
              </button>
              <button
                onClick={() => onNavigate('operator')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-[#141619] font-bold text-sm border border-black/15 hover:bg-[#FFF9E6] active:scale-95 transition-all"
              >
                <Navigation className="w-4 h-4 text-[#F5B700] fill-[#F5B700]" />
                <span>Operator Field App</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-black/10 max-w-md">
              <div>
                <div className="font-display font-bold text-2xl sm:text-3xl text-[#141619] tabular-nums">{machines.length || 10}</div>
                <div className="text-[11px] font-semibold text-neutral-500">Heavy Machines</div>
              </div>
              <div>
                <div className="font-display font-bold text-2xl sm:text-3xl text-[#141619] tabular-nums">{dash?.kpis?.open_queue_count ?? 20}</div>
                <div className="text-[11px] font-semibold text-neutral-500">Open Queue</div>
              </div>
              <div>
                <div className="font-display font-bold text-2xl sm:text-3xl text-[#141619] tabular-nums">{formatINR(dash?.kpis?.billed_income_paise)}</div>
                <div className="text-[11px] font-semibold text-neutral-500">Season Billed</div>
              </div>
            </div>
          </div>

          {/* Yellow Geometric Showcase Panel */}
          <div className="lg:col-span-6 relative">
            <div className="relative rounded-3xl bg-[#F5B700] p-6 sm:p-8 overflow-hidden shadow-xl shadow-[#F5B700]/25 border border-black/10">
              <div className="absolute -right-12 -top-12 w-56 h-56 bg-[#FFC107] rounded-full opacity-60" />
              <div className="absolute bottom-0 left-0 right-0 h-3 hazard-accent opacity-90" />

              <div className="relative z-10 flex items-center justify-between mb-3">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#141619] text-white text-xs font-bold shadow-md">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{availCount} Units Ready Now</span>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#141619] bg-white/70 px-2.5 py-1 rounded-full">
                  Zero Overlaps
                </span>
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-2 items-end py-3">
                <AgriSVG kind="tractor" />
                <AgriSVG kind="seed_drill" />
              </div>

              <div className="relative z-10 mt-3 bg-white/95 backdrop-blur rounded-2xl p-3.5 border border-black/10 flex items-center justify-between gap-3 shadow-md">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF9E6] flex items-center justify-center text-[#141619]">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#141619]">OTP Farmer Confirmation</div>
                    <div className="text-[11px] text-neutral-500">Every bill traces to meter, photo & proof</div>
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('billing')}
                  className="px-3.5 py-1.5 rounded-full bg-[#141619] text-[#F5B700] text-xs font-bold hover:bg-neutral-800 shrink-0"
                >
                  View Bills
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Category Strip with Custom Agri SVGs */}
      <div>
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-[#141619]">Fleet & Implement Catalogue</h2>
            <p className="text-xs text-neutral-500">Standard rates — active Sarpanch group members get discounted cards automatically.</p>
          </div>
          <button onClick={() => onNavigate('tools')} className="text-xs font-bold text-[#141619] hover:text-[#F5B700] transition-colors">
            Small Tools →
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {meta.products.map((p) => (
            <button
              key={p.id}
              onClick={() => onNavigate('schedule')}
              className="group text-left rounded-3xl bg-white hover:bg-[#FFF9E6] border border-black/10 p-4 flex flex-col justify-between transition-all hover:shadow-lg hover:-translate-y-0.5"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] text-[10px] font-bold uppercase tracking-wider text-neutral-600 border border-black/5">
                    per {p.billing_unit.toLowerCase()}
                  </span>
                  <span className="text-[11px] font-semibold text-neutral-400">{p.acres_per_hour} ac/h</span>
                </div>
                <div className="h-28 flex items-center justify-center p-2 group-hover:scale-105 transition-transform">
                  <AgriSVG kind={pickAgriSVG(p.code)} />
                </div>
              </div>
              <div className="pt-2 border-t border-black/5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-[#141619] truncate">{p.name}</div>
                  <div className="text-[11px] text-neutral-500 truncate">{p.name_hi}</div>
                  <div className="font-display font-bold text-base text-[#141619] tabular-nums mt-0.5">
                    {formatINR(p.base_rate_paise)}
                  </div>
                </div>
                <span className="w-8 h-8 rounded-full bg-[#141619] text-[#F5B700] flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* High-Contrast Dark Charcoal Seasonal Specialities */}
      <div className="bg-[#141619] text-white rounded-3xl p-6 sm:p-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#F5B700]">Indore Crop Calendar</span>
            <h2 className="font-display font-bold text-2xl sm:text-3xl mt-1">Built for Every Peak Rush</h2>
          </div>
          <p className="text-xs sm:text-sm text-neutral-400 max-w-md">
            Hard guarantees protect farmers during 100mm rain rushes, whitefly outbreaks, and harvest breakdowns.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[
            { icon: CloudRain, title: 'Sowing Rush (June)', desc: '20 requests chase 8 tractors — fair queue with audited overrides.', page: 'queue' as NavPage },
            { icon: SprayCan, title: 'Whitefly Spray (Aug)', desc: 'Battery sprayers tracked with ₹1,000 deposit & damage settlement.', page: 'tools' as NavPage },
            { icon: Wheat, title: 'Wheat Harvest (Mar)', desc: 'Combine breakdown auto-pauses active jobs & alerts farmers.', page: 'fleet' as NavPage },
            { icon: Tractor, title: 'Post-Harvest Billing', desc: 'Straw Reaper follow-up, 0% GST bills & ledger reconciliation.', page: 'billing' as NavPage },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.title}
                onClick={() => onNavigate(c.page)}
                className="text-left group rounded-2xl bg-[#23272D] border border-white/10 p-5 hover:-translate-y-1 hover:border-[#F5B700]/60 transition-all"
              >
                <div className="w-10 h-1 bg-[#F5B700] rounded-full mb-4" />
                <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-[#F5B700] mb-3 group-hover:bg-[#F5B700] group-hover:text-[#141619] transition-colors">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base mb-1">{c.title}</h3>
                <p className="text-xs text-neutral-400 leading-relaxed mb-3">{c.desc}</p>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F5B700]">
                  Open <CheckCircle2 className="w-3 h-3" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
