import React, { useState } from 'react';
import { Wheat, ShieldCheck, Tractor, Wrench, UserCheck } from 'lucide-react';
import { api, setSession } from '../api';
import type { User } from '../types';

const DEMO_ACCOUNTS = [
  { label: 'Owner (मालिक)', id: 'owner@dharti.agri', role: 'OWNER', icon: ShieldCheck, desc: 'Full financials, overrides, dashboard' },
  { label: 'Manager (प्रबंधक)', id: 'manager@dharti.agri', role: 'MANAGER', icon: UserCheck, desc: 'Intake, queue, schedule, billing, tools' },
  { label: 'Operator (ऑपरेटर)', id: 'op1@dharti.agri', role: 'OPERATOR', icon: Tractor, desc: 'Mobile-first field job capture (Hindi)' },
  { label: 'Mechanic (मैकेनिक)', id: 'mechanic@dharti.agri', role: 'MECHANIC', icon: Wrench, desc: 'Breakdowns, engine-hour service, spares' },
];

export function LoginPage({ onLogin }: { onLogin: (user: User) => void }) {
  const [identifier, setIdentifier] = useState('owner@dharti.agri');
  const [password, setPassword] = useState('dharti123');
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
    <div className="min-h-screen bg-[#faf8f4] flex items-center justify-center p-4">
      <div className="max-w-4xl w-full grid md:grid-cols-2 bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
        <div className="bg-[#14532d] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-emerald-800/80 border border-emerald-700 text-xs font-semibold text-amber-300 mb-6">
              <Wheat className="w-4 h-4" />
              Indore • 40 Villages • 1,200 Farmers
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Dharti Agri Rentals
            </h1>
            <p className="text-lg text-emerald-100 mt-1 font-medium">धरती एग्री रेंटल्स</p>
            <p className="text-sm text-emerald-200/90 mt-4 leading-relaxed">
              One unified platform taking farmers from the first missed call to the last harvest payment — with
              database-enforced zero double-booking, auditable queues, evidence-based billing, and 0% GST agricultural compliance.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 mt-8 pt-6 border-t border-emerald-800">
            <div>
              <div className="text-xl font-bold text-amber-400">8+5+2</div>
              <div className="text-[11px] text-emerald-200">Fleet Assets</div>
            </div>
            <div>
              <div className="text-xl font-bold text-amber-400">0% GST</div>
              <div className="text-[11px] text-emerald-200">Agri Exempt</div>
            </div>
            <div>
              <div className="text-xl font-bold text-amber-400">ACID</div>
              <div className="text-[11px] text-emerald-200">No Overlaps</div>
            </div>
          </div>
        </div>

        <div className="p-8">
          <h2 className="text-xl font-bold text-stone-900">Sign In to Console</h2>
          <p className="text-xs text-stone-500 mt-1">Demo password for all seeded roles: <code className="bg-stone-100 px-1.5 py-0.5 rounded font-mono">dharti123</code></p>

          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              doLogin(identifier, password);
            }}
          >
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Email or Phone</label>
              <input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#14532d]"
                placeholder="owner@dharti.agri"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#14532d]"
              />
            </div>
            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#14532d] hover:bg-[#166534] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-stone-200">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-2.5">
              Quick Demo Face Switch
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => doLogin(acc.id, 'dharti123')}
                    className="text-left p-2.5 rounded-lg border border-stone-200 hover:border-[#14532d] hover:bg-emerald-50/40 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-xs text-stone-900">
                      <Icon className="w-3.5 h-3.5 text-[#14532d]" />
                      {acc.label}
                    </div>
                    <div className="text-[10px] text-stone-500 mt-0.5 leading-snug">{acc.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
