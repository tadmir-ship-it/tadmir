import { CircleDot, Flag, Inbox, StickyNote, Tags, UserPlus, UserCog } from 'lucide-react';
import t from '../i18n/index.js';

const g = t.modifiedLog;

// Icon and colour for each kind of change, the same in the Modified log, the dashboard and a claim's history.
export const CHANGE_ICON = {
  new_claim: { icon: Inbox, tone: 'bg-brand-soft text-brand' },
  assignment: { icon: UserPlus, tone: 'bg-[#EEF0FD] text-[#3949C8]' },
  priority: { icon: Flag, tone: 'bg-[#FCE8E6] text-[#C5221F]' },
  status: { icon: CircleDot, tone: 'bg-[#FEF7E0] text-[#A35200]' },
  note: { icon: StickyNote, tone: 'bg-[#F1F3F4] text-ink-3' },
  staff_account: { icon: UserCog, tone: 'bg-[#E4F7FB] text-[#00838F]' },
  category: { icon: Tags, tone: 'bg-[#E6F4EA] text-[#137333]' },
};

export function actorName(row) {
  if (row.actor_type === 'system') return g.system;
  if (row.actor_type === 'customer') return g.customer;
  return row.actor?.name ?? g.deletedUser;
}

// "In progress → **Resolved**" for value changes; the stored summary for everything else.
export function Change({ row }) {
  if (['status', 'priority', 'assignment'].includes(row.change_type) && row.after) {
    const auto = row.actor_type === 'system' ? ` ${g.autoClose}` : '';
    return <>{t.label(row.before) ?? g.unassigned} → <strong>{t.label(row.after)}</strong>{auto}</>;
  }
  if (row.change_type === 'note' && row.after) return <span className="break-words">{g.noteAdded(row.after)}</span>;
  const text = row.summary.replace(/^CLM-\d{4}-\d+: /, '');
  return <span className="break-words">{g.summary(text)}</span>;
}
