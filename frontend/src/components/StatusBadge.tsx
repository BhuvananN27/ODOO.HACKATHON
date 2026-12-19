const COLOR_MAP: Record<string, string> = {
  AVAILABLE: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PAID: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SETTLED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  RESOLVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CONVERTED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SENT: 'bg-emerald-50 text-emerald-800 border-emerald-200',

  PLANNED: 'bg-sky-50 text-sky-800 border-sky-200',
  SCHEDULED: 'bg-sky-50 text-sky-800 border-sky-200',
  STARTED: 'bg-blue-50 text-blue-800 border-blue-200',
  IN_USE: 'bg-blue-50 text-blue-800 border-blue-200',
  IN_PROGRESS: 'bg-blue-50 text-blue-800 border-blue-200',
  ISSUED: 'bg-amber-50 text-amber-800 border-amber-200',
  BILLED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  SUGGESTED: 'bg-amber-50 text-amber-800 border-amber-200',
  TRIAGED: 'bg-sky-50 text-sky-800 border-sky-200',
  CALLED_BACK: 'bg-sky-50 text-sky-800 border-sky-200',
  QUEUED: 'bg-stone-100 text-stone-700 border-stone-200',
  PENDING: 'bg-stone-100 text-stone-600 border-stone-200',

  PARTIALLY_PAID: 'bg-amber-50 text-amber-800 border-amber-200',
  SERVICE_DUE: 'bg-amber-100 text-amber-900 border-amber-300',
  HIGH: 'bg-amber-100 text-amber-900 border-amber-300',
  MEDIUM: 'bg-yellow-50 text-yellow-800 border-yellow-200',
  PAUSED: 'bg-amber-100 text-amber-900 border-amber-300',
  ADJUSTED: 'bg-purple-50 text-purple-800 border-purple-200',
  ENDED: 'bg-teal-50 text-teal-800 border-teal-200',
  NEW: 'bg-amber-100 text-amber-900 border-amber-300',

  BROKEN: 'bg-red-100 text-red-900 border-red-300',
  AT_RISK: 'bg-red-100 text-red-900 border-red-300',
  DISPUTED: 'bg-red-100 text-red-900 border-red-300',
  OVERDUE: 'bg-red-100 text-red-900 border-red-300',
  ESCALATED: 'bg-red-100 text-red-900 border-red-300',
  CRITICAL: 'bg-red-100 text-red-900 border-red-300',
  IN_REPAIR: 'bg-orange-100 text-orange-900 border-orange-300',
  REJECTED: 'bg-stone-200 text-stone-700 border-stone-300',
  DUPLICATE: 'bg-stone-200 text-stone-600 border-stone-300',
  FLAGGED: 'bg-red-50 text-red-800 border-red-200',
  OVERRIDE: 'bg-orange-100 text-orange-900 border-orange-300',
  ON_LEAVE: 'bg-stone-200 text-stone-700 border-stone-300',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const cls = COLOR_MAP[status] || 'bg-stone-100 text-stone-700 border-stone-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wide border whitespace-nowrap ${cls}`}>
      {label || status.replace(/_/g, ' ')}
    </span>
  );
}
