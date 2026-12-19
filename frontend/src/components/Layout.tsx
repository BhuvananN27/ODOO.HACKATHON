import React from 'react';
import {
  LayoutDashboard,
  Inbox,
  ListOrdered,
  CalendarClock,
  Users,
  ReceiptIndianRupee,
  Tractor,
  Wrench,
  Smartphone,
  Settings,
  LogOut,
  Wheat,
} from 'lucide-react';
import type { User } from '../types';

export type NavPage =
  | 'dashboard'
  | 'inbox'
  | 'queue'
  | 'schedule'
  | 'farmers'
  | 'billing'
  | 'fleet'
  | 'tools'
  | 'operator'
  | 'admin';

const NAV_ITEMS: { id: NavPage; label: string; icon: React.FC<{ className?: string }>; group: string }[] = [
  { id: 'dashboard', label: 'Owner Dashboard', icon: LayoutDashboard, group: 'Office' },
  { id: 'inbox', label: 'Intake Inbox', icon: Inbox, group: 'Office' },
  { id: 'queue', label: 'Fair Queue', icon: ListOrdered, group: 'Office' },
  { id: 'schedule', label: 'Schedule Board', icon: CalendarClock, group: 'Office' },
  { id: 'farmers', label: 'Farmers & Fields', icon: Users, group: 'Office' },
  { id: 'billing', label: 'Billing & Ledger', icon: ReceiptIndianRupee, group: 'Office' },
  { id: 'fleet', label: 'Fleet & Mechanic', icon: Tractor, group: 'Operations' },
  { id: 'tools', label: 'Small Tools', icon: Wrench, group: 'Operations' },
  { id: 'operator', label: 'Operator App (PWA)', icon: Smartphone, group: 'Field View' },
  { id: 'admin', label: 'Admin & Audit', icon: Settings, group: 'System' },
];

export function Layout({
  user,
  page,
  onNavigate,
  onLogout,
  children,
}: {
  user: User;
  page: NavPage;
  onNavigate: (p: NavPage) => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const isOperatorOnly = user.role === 'OPERATOR';

  return (
    <div className="min-h-screen flex bg-[#faf8f4] text-stone-900">
      <aside className="no-print w-64 shrink-0 bg-[#14532d] text-emerald-50 flex flex-col border-r border-emerald-950 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-emerald-800/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-amber-500 text-stone-950 flex items-center justify-center shadow-sm">
              <Wheat className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm leading-tight text-white">Dharti Agri Rentals</div>
              <div className="text-[11px] text-emerald-200">धरती एग्री • इंदौर</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {(isOperatorOnly ? NAV_ITEMS.filter((n) => n.id === 'operator') : NAV_ITEMS).map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-white text-[#14532d] shadow-sm'
                    : 'text-emerald-100 hover:bg-emerald-800/60 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#14532d]' : 'text-emerald-300'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-emerald-800/70 bg-[#0f3f22]">
          <div className="px-2 py-1.5 mb-2">
            <div className="text-xs font-semibold text-white truncate">{user.name}</div>
            <div className="text-[11px] text-emerald-300 flex items-center justify-between">
              <span>{user.role}</span>
              <span className="font-mono">{user.phone}</span>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-900/70 hover:bg-emerald-800 text-emerald-100 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-5 py-6">{children}</div>
      </main>
    </div>
  );
}
