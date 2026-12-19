import { useState } from 'react';
import { ShieldCheck, UserCheck, Tractor, Wrench, ArrowUpRight, Truck } from 'lucide-react';
import { api, setSession } from '../api';
import { AgriSVG } from '../components/AgriSVGs';
import type { User } from '../types';

const DEMO_ACCOUNTS = [
  { label: 'Owner (मालिक)', id: 'owner@dharti.agri', role: 'OWNER', icon: ShieldCheck, desc: 'P&L, overrides, config' },
  { label: 'Manager (प्रबंधक)', id: 'manager@dharti.agri', role: 'MANAGER', icon: UserCheck, desc: 'Queue, dispatch, billing' },
  { label: 'Operator (ऑपरेटर)', id: 'op1@dharti.agri', role: 'OPERATOR', icon: Tractor, desc: 'Field jobs & OTP (Hindi)' },
  { label: 'Mechanic (मैकेनिक)', id: 'mechanic@dharti.agri', role: 'MECHANIC', icon: Wrench, desc: 'Breakdowns & service' },
];

export function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  // C17: Do NOT pre-fill privileged owner credentials on initial render
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function doLogin(id: string, pw: string) {
    setError('');
    setLoading(true);
    try {
      const res = await api<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: id, password: pw }),
      });
      setSession(res.token, res.user);
      onLogin(res.user);
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen blueprint-grid flex items-center justify-center p-4 sm:p-8">
      <div className="max-w-5xl w-full grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Sign-in Card */}
        <div className="lg:col-span-6 bg-white rounded-3xl border border-black/10 p-7 sm:p-10 shadow-xl shadow-black/5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-6">
              <div className="w-10 h-10 rounded-xl bg-[#141619] flex items-center justify-center shadow-sm">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path d="M5 6L12 3L19 6L12 9L5 6Z" fill="#FFC107" />
                  <path d="M5 12L12 9L19 12L12 15L5 12Z" fill="#F5B700" />
                  <path d="M5 18L12 15L19 18L12 21L5 18Z" fill="#FFFFFF" />
                </svg>
              </div>
              <div>
                <div className="font-display font-bold text-2xl leading-none tracking-tight text-[#141619]">DHARTI</div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">Agri Rentals • Indore</div>
              </div>
            </div>

            <h1 className="font-display font-bold text-3xl sm:text-4xl text-[#141619] leading-tight uppercase">
              Precision Fleet <span className="bg-[#141619] text-[#F5B700] px-2 rounded-md inline-block -rotate-1">& Dispatch</span>
            </h1>
            <p className="text-sm text-neutral-600 mt-3 leading-relaxed">
              From missed calls to post-harvest payments — database-enforced conflict-free scheduling, OTP-verified farmer confirmation, and 0% GST agricultural billing.
            </p>

            <form
              className="mt-6 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                doLogin(identifier, password);
              }}
            >
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">Email or Phone</label>
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#FAF8F5] border border-black/15 text-sm font-medium focus:outline-none focus:border-[#F5B700] focus:ring-2 focus:ring-[#F5B700]/30"
                  placeholder="Enter email or phone"
                  autoComplete="username"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl bg-[#FAF8F5] border border-black/15 text-sm font-medium focus:outline-none focus:border-[#F5B700] focus:ring-2 focus:ring-[#F5B700]/30"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={loading || !identifier || !password}
                className="w-full py-3.5 rounded-full bg-[#141619] hover:bg-neutral-800 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{loading ? 'Signing In...' : 'Sign In to Console'}</span>
                <ArrowUpRight className="w-4 h-4 text-[#F5B700]" />
              </button>
            </form>
          </div>

          <div className="mt-6 pt-5 border-t border-black/10">
            <div className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 mb-2.5">
              Demo Sandbox Role Switch (password: <code className="bg-neutral-100 px-1.5 py-0.5 rounded font-mono">dharti123</code>)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => doLogin(acc.id, 'dharti123')}
                    className="text-left p-2.5 rounded-2xl border border-black/10 bg-[#FAF8F5] hover:bg-[#FFF9E6] hover:border-[#F5B700] transition-all"
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[#141619]">
                      <Icon className="w-3.5 h-3.5 text-[#141619]" />
                      {acc.label}
                    </div>
                    <div className="text-[10px] text-neutral-500 mt-0.5">{acc.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right EQUIRT-Style Bold Harvest Yellow Hero Panel */}
        <div className="lg:col-span-6 relative rounded-3xl bg-[#F5B700] p-7 sm:p-10 overflow-hidden shadow-xl shadow-[#F5B700]/25 border border-black/10 flex flex-col justify-between min-h-[420px]">
          <div className="absolute -right-12 -top-12 w-56 h-56 bg-[#FFC107] rounded-full opacity-70" />
          <div className="absolute bottom-0 left-0 right-0 h-3.5 hazard-accent opacity-90" />

          <div className="relative z-10 flex items-center justify-between">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#141619] text-white text-xs font-bold shadow-md">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>10 Fleet Units Active</span>
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#141619] bg-white/70 px-3 py-1 rounded-full">
              Indore • 40 Villages
            </span>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-2 items-end py-4">
            <AgriSVG kind="tractor" />
            <AgriSVG kind="combine" />
          </div>

          <div className="relative z-10 bg-white/95 backdrop-blur rounded-2xl p-4 border border-black/10 shadow-md space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#FFF9E6] flex items-center justify-center text-[#141619]">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-[#141619]">PostgreSQL Exclusion-Constraint Dispatch</div>
                <div className="text-[11px] text-neutral-500">ACID bundle reservations • 0% GST • OTP Proof</div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-black/5 text-center">
              <div><div className="font-display font-bold text-lg text-[#141619] tabular-nums">1,200</div><div className="text-[10px] font-semibold text-neutral-500">Farmers</div></div>
              <div><div className="font-display font-bold text-lg text-[#141619] tabular-nums">0%</div><div className="text-[10px] font-semibold text-neutral-500">Agri GST</div></div>
              <div><div className="font-display font-bold text-lg text-[#141619] tabular-nums">20/20</div><div className="text-[10px] font-semibold text-neutral-500">Tests Pass</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
