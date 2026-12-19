import React, { useEffect } from 'react';
import {
  Sparkles,
  LayoutDashboard,
  Inbox,
  ListOrdered,
  CalendarClock,
  Users,
  ReceiptIndianRupee,
  Tractor,
  Wrench,
  Smartphone,
  Monitor,
  Settings,
  LogOut,
  Signal,
  Wifi,
  BatteryFull,
} from 'lucide-react';
import type { User } from '../types';

export type NavPage =
  | 'showcase'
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

const OFFICE_TABS: { id: NavPage; label: string; short: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'showcase', label: 'Showcase', short: 'Home', icon: Sparkles },
  { id: 'dashboard', label: 'Dashboard', short: 'Stats', icon: LayoutDashboard },
  { id: 'inbox', label: 'Inbox', short: 'Inbox', icon: Inbox },
  { id: 'queue', label: 'Queue', short: 'Queue', icon: ListOrdered },
  { id: 'schedule', label: 'Dispatch', short: 'Dispatch', icon: CalendarClock },
  { id: 'farmers', label: 'Farmers', short: 'Farmers', icon: Users },
  { id: 'billing', label: 'Billing', short: 'Bills', icon: ReceiptIndianRupee },
  { id: 'fleet', label: 'Fleet', short: 'Fleet', icon: Tractor },
  { id: 'tools', label: 'Tools', short: 'Tools', icon: Wrench },
  { id: 'operator', label: 'Operator', short: 'Field', icon: Smartphone },
  { id: 'admin', label: 'Admin', short: 'Admin', icon: Settings },
];

export function Layout({
  user,
  page,
  mobileFrame,
  onToggleMobileFrame,
  onNavigate,
  onLogout,
  children,
}: {
  user: User;
  page: NavPage;
  mobileFrame: boolean;
  onToggleMobileFrame: () => void;
  onNavigate: (p: NavPage) => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    document.body.classList.toggle('mobile-frame-active', mobileFrame);
    return () => document.body.classList.remove('mobile-frame-active');
  }, [mobileFrame]);

  const visibleTabs =
    user.role === 'OPERATOR'
      ? OFFICE_TABS.filter((t) => t.id === 'operator')
      : user.role === 'MECHANIC'
      ? OFFICE_TABS.filter((t) => t.id === 'fleet')
      : OFFICE_TABS;

  const mobileTabs =
    user.role === 'OPERATOR'
      ? visibleTabs
      : user.role === 'MECHANIC'
      ? visibleTabs
      : [
          OFFICE_TABS[0], // Showcase
          OFFICE_TABS[4], // Dispatch
          OFFICE_TABS[8], // Tools
          OFFICE_TABS[9], // Operator
          OFFICE_TABS[1], // Dashboard
        ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Global Sticky Navigation Bar */}
      <header className="no-print sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-black/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <button
            onClick={() => onNavigate(user.role === 'OPERATOR' ? 'operator' : user.role === 'MECHANIC' ? 'fleet' : 'showcase')}
            className="flex items-center gap-2.5 group focus:outline-none shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#141619] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M5 6L12 3L19 6L12 9L5 6Z" fill="#FFC107" />
                <path d="M5 12L12 9L19 12L12 15L5 12Z" fill="#F5B700" />
                <path d="M5 18L12 15L19 18L12 21L5 18Z" fill="#FFFFFF" />
              </svg>
            </div>
            <div className="text-left leading-none">
              <span className="font-display font-bold text-xl tracking-tight text-[#141619] block">DHARTI</span>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">Agri Fleet</span>
            </div>
          </button>

          {/* Desktop Horizontal Pill Navigation */}
          <nav className="hidden xl:flex items-center gap-0.5 bg-neutral-100 p-1 rounded-full border border-black/5 overflow-x-auto max-w-[780px]">
            {visibleTabs.map((item) => {
              const active = page === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#141619] text-[#F5B700] shadow-sm'
                      : 'text-neutral-600 hover:text-[#141619]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onToggleMobileFrame}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border border-black/15 bg-[#FAF8F5] hover:bg-[#FFF9E6] transition-colors"
              title="Preview in Mobile Phone Frame"
            >
              {mobileFrame ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
              <span>{mobileFrame ? 'Desktop' : 'Mobile Frame'}</span>
            </button>

            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full bg-[#FFF9E6] border border-[#F5B700]/40 text-[10px] font-bold uppercase tracking-wider text-[#141619]">
              {user.role}
            </span>

            <button
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141619] text-white hover:bg-neutral-800 text-xs font-bold transition-colors"
              title={`Sign out (${user.name})`}
            >
              <LogOut className="w-3.5 h-3.5 text-[#F5B700]" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Tablet/Compact horizontal scroll tab strip */}
        <div className="xl:hidden border-t border-black/5 bg-white/80 px-4 py-1.5 flex items-center gap-1 overflow-x-auto">
          {visibleTabs.map((item) => {
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                  active ? 'bg-[#141619] text-[#F5B700]' : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* App Shell (Transforms into Phone Frame when Mobile Frame is active) */}
      <div className={mobileFrame ? 'phone-bezel w-full' : 'flex-1 flex flex-col'}>
        {mobileFrame && (
          <div className="no-print flex items-center justify-between px-6 pt-3 pb-2 bg-[#FAF8F5] text-xs font-bold text-[#141619] border-b border-black/5 shrink-0">
            <span>9:41</span>
            <div className="w-20 h-4 bg-[#141619] rounded-full" />
            <div className="flex items-center gap-1.5">
              <Signal className="w-3.5 h-3.5" />
              <Wifi className="w-3.5 h-3.5" />
              <BatteryFull className="w-4 h-4" />
            </div>
          </div>
        )}

        <main className={mobileFrame ? 'flex-1 overflow-y-auto px-3 py-4 pb-24' : 'flex-1 pb-24 md:pb-12'}>
          <div className={mobileFrame ? 'view-panel' : 'view-panel max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8'}>
            {children}
          </div>
        </main>

        {/* Bottom Mobile Tab Bar */}
        <nav
          className={`no-print bg-white/95 backdrop-blur-md border-t border-black/10 px-2 py-2 flex items-center justify-around ${
            mobileFrame ? 'absolute bottom-0 left-0 right-0 z-30' : 'md:hidden fixed bottom-0 left-0 right-0 z-30'
          }`}
        >
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold transition-all ${
                  active ? 'text-[#141619] bg-[#F5B700]/25' : 'text-neutral-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.short}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
