import t from '../i18n/index.js';

const STATUS_STYLE = {
  new: 'bg-brand-soft text-brand',
  in_progress: 'bg-amber-50 text-amber-800',
  resolved: 'bg-green-50 text-green-800',
  closed: 'bg-slate-100 text-slate-700',
};

const PRIORITY_STYLE = {
  high: 'bg-red-50 text-red-700',
  medium: 'bg-amber-50 text-amber-800',
  low: 'bg-slate-100 text-slate-700',
};

export function StatusBadge({ status, large = false }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 font-bold whitespace-nowrap ${large ? 'text-[13px]' : 'text-xs'} ${STATUS_STYLE[status]}`}>
      {t.status[status]}
    </span>
  );
}

export function PriorityBadge({ priority, large = false }) {
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 font-bold whitespace-nowrap ${large ? 'text-[13px]' : 'text-xs'} ${PRIORITY_STYLE[priority]}`}>
      {t.priority[priority]}
    </span>
  );
}

export function OverdueBadge({ children }) {
  return <span className="inline-block rounded-md bg-red-700 text-white px-1.5 py-px text-[11px] font-bold whitespace-nowrap">{children ?? t.claims.overdue}</span>;
}
