const COLOR_MAP: Record<string, string> = {
  AVAILABLE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PAID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SETTLED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CONVERTED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SENT: 'bg-emerald-50 text-emerald-800 border-emerald-200',

  PLANNED: 'bg-[#FFF9E6] text-[#141619] border-[#F5B700]/50',
  SCHEDULED: 'bg-[#FFF9E6] text-[#141619] border-[#F5B700]/50',
  STARTED: 'bg-[#141619] text-[#F5B700] border-[#141619]',
  IN_USE: 'bg-[#141619] text-[#F5B700] border-[#141619]',
  IN_PROGRESS: 'bg-[#141619] text-[#F5B700] border-[#141619]',
  ISSUED: 'bg-amber-100 text-amber-900 border-amber-300',
  BILLED: 'bg-neutral-900 text-white border-neutral-900',
  SUGGESTED: 'bg-[#FFF9E6] text-amber-900 border-[#F5B700]/60',
  TRIAGED: 'bg-sky-50 text-sky-800 border-sky-200',
  CALLED_BACK: 'bg-sky-50 text-sky-800 border-sky-200',
  QUEUED: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  PENDING: 'bg-neutral-100 text-neutral-600 border-neutral-200',

  PARTIALLY_PAID: 'bg-amber-100 text-amber-900 border-amber-300',
  SERVICE_DUE: 'bg-[#F5B700]/25 text-[#141619] border-[#F5B700]',
  HIGH: 'bg-amber-100 text-amber-900 border-amber-300',
  MEDIUM: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  PAUSED: 'bg-amber-100 text-amber-900 border-amber-300',
  ADJUSTED: 'bg-purple-50 text-purple-800 border-purple-200',
  ENDED: 'bg-teal-50 text-teal-800 border-teal-200',
  NEW: 'bg-[#F5B700] text-[#141619] border-[#141619]/15',

  BROKEN: 'bg-rose-100 text-rose-900 border-rose-300',
  AT_RISK: 'bg-rose-100 text-rose-900 border-rose-300',
  DISPUTED: 'bg-rose-100 text-rose-900 border-rose-300',
  OVERDUE: 'bg-rose-100 text-rose-900 border-rose-300',
  ESCALATED: 'bg-rose-100 text-rose-900 border-rose-300',
  CRITICAL: 'bg-rose-600 text-white border-rose-700',
  IN_REPAIR: 'bg-orange-100 text-orange-900 border-orange-300',
  REJECTED: 'bg-neutral-200 text-neutral-700 border-neutral-300',
  DUPLICATE: 'bg-neutral-200 text-neutral-600 border-neutral-300',
  FLAGGED: 'bg-rose-50 text-rose-800 border-rose-200',
  OVERRIDE: 'bg-orange-100 text-orange-900 border-orange-300',
  ON_LEAVE: 'bg-neutral-200 text-neutral-700 border-neutral-300',
  CANCELLED: 'bg-neutral-200 text-neutral-600 border-neutral-300',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const cls = COLOR_MAP[status] || 'bg-neutral-100 text-neutral-700 border-neutral-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border whitespace-nowrap ${cls}`}>
      {label || status.replace(/_/g, ' ')}
    </span>
  );
}
