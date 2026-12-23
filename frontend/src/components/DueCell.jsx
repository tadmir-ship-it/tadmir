import { AlertTriangle, Timer } from 'lucide-react';
import t from '../i18n/index.js';
import { shortDate, shortDateTime } from '../services/format.js';

const c = t.claims;

// Deadline in a claim table: red pill when overdue, green auto-close date when resolved, plain time otherwise.
export default function DueCell({ row }) {
  if (row.status === 'resolved') {
    return <span className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold bg-[#E6F4EA] text-[#137333]">{c.autoClose} {shortDate(row.auto_close_at)}</span>;
  }
  if (row.status === 'closed') return <span className="text-gray-400">—</span>;
  if (row.overdue) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold bg-[#FCE8E6] text-[#C5221F]">
        <AlertTriangle size={13} aria-hidden="true" />{shortDateTime(row.due_at)} · {c.overdue}
      </span>
    );
  }
  return <span className="inline-flex items-center gap-1.5 text-ink-3"><Timer size={14} aria-hidden="true" className="text-[#80868B]" />{shortDateTime(row.due_at)}</span>;
}
