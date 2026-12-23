import { Activity, ArrowRight, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import t from '../i18n/index.js';
import { shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';
import Avatar from './Avatar.jsx';
import CardHeader from './CardHeader.jsx';
import { CHANGE_ICON, Change, actorName } from './ChangeText.jsx';

const d = t.dashboard;
const card = 'bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0';
const RADIUS = 42;
const ROUND = 2 * Math.PI * RADIUS;

// Ring chart with the total in the middle. `parts`: [{ key, label, value, color }].
export function StatusRing({ parts, total, caption }) {
  let start = 0;
  return (
    <div className="relative w-[136px] h-[136px] shrink-0" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="#F1F3F4" strokeWidth="12" />
        {total > 0 && parts.filter((p) => p.value > 0).map((p) => {
          const length = (p.value / total) * ROUND;
          const offset = -start;
          start += length;
          return <circle key={p.key} cx="50" cy="50" r={RADIUS} fill="none" stroke={p.color} strokeWidth="12" strokeDasharray={`${length} ${ROUND - length}`} strokeDashoffset={offset} />;
        })}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center leading-tight" aria-hidden="true">
        <span className="text-[28px] font-bold tabular-nums">{total}</span>
        <span className="text-[11.5px] text-ink-2">{caption}</span>
      </span>
    </div>
  );
}

function PanelLink({ to, children }) {
  return (
    <Link to={to} className="shrink-0 inline-flex items-center gap-1 min-h-[36px] text-[13px] font-bold text-brand no-underline hover:underline">
      {children}<ArrowRight size={15} aria-hidden="true" />
    </Link>
  );
}

function usePanel(path) {
  const api = useApi();
  const [state, setState] = useState({ data: null, failed: false });
  useEffect(() => {
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setState({ data, failed: false }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ data: null, failed: true }); });
    return () => controller.abort();
  }, [api, path]);
  return state;
}

function PanelText({ failed, children }) {
  return <p role={failed ? 'alert' : undefined} className={`m-0 px-6 py-8 text-center text-[13px] ${failed ? 'text-red-700' : 'text-ink-2'}`}>{children}</p>;
}

// Open claims per active staff member; the red part of the bar is overdue.
export function TeamWorkload() {
  const { data, failed } = usePanel('/staff');
  const staff = (data ?? []).filter((p) => p.role === 'staff' && p.is_active).sort((a, b) => b.open_claims - a.open_claims || a.name.localeCompare(b.name));
  const most = Math.max(1, ...staff.map((p) => p.open_claims));
  return (
    <section className={`flex-[1_1_360px] ${card}`}>
      <CardHeader icon={Users} tone="bg-[#EEF0FD] text-[#3949C8]" title={d.teamTitle} help={d.teamHelp} right={<PanelLink to="/settings">{d.teamLink}</PanelLink>} />
      {failed && <PanelText failed>{d.panelFailed}</PanelText>}
      {!data && !failed && <PanelText>{t.loading}</PanelText>}
      {data && staff.length === 0 && <PanelText>{d.teamEmpty}</PanelText>}
      <ul className="list-none m-0 px-4 sm:px-6 py-2">
        {staff.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-3 border-b border-line-soft last:border-b-0">
            <Avatar name={p.name} />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="font-bold text-ink break-words min-w-0">{p.name}</span>
                {p.overdue_claims > 0 && <span className="rounded-full px-2 py-px text-[11.5px] font-bold bg-[#FCE8E6] text-[#C5221F]">{d.teamOverdue(p.overdue_claims)}</span>}
                <span className="ml-auto text-[13px] text-ink-2 tabular-nums">{d.teamOpen(p.open_claims)}</span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[#F1F3F4] overflow-hidden flex" aria-hidden="true">
                <span className="h-full bg-[#C5221F]" style={{ width: `${(p.overdue_claims / most) * 100}%` }} />
                <span className="h-full bg-brand" style={{ width: `${((p.open_claims - p.overdue_claims) / most) * 100}%` }} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The latest rows of the Modified log as a timeline.
export function RecentActivity() {
  const { data, failed } = usePanel('/change-logs');
  const rows = (data?.items ?? []).slice(0, 5);
  return (
    <section className={`flex-[2_1_440px] ${card}`}>
      <CardHeader icon={Activity} tone="bg-[#E4F7FB] text-[#00838F]" title={d.activityTitle} help={d.activityHelp} right={<PanelLink to="/modified-log">{d.activityLink}</PanelLink>} />
      {failed && <PanelText failed>{d.panelFailed}</PanelText>}
      {!data && !failed && <PanelText>{t.loading}</PanelText>}
      {data && rows.length === 0 && <PanelText>{d.activityEmpty}</PanelText>}
      <ol className="list-none m-0 px-4 sm:px-6 py-5">
        {rows.map((row, i) => (
          <TimelineItem key={row.id} type={row.change_type} last={i === rows.length - 1}
            title={<>{t.modifiedLog.types[row.change_type]}{row.target_type === 'claim' && row.target_label && <> · <Link to={`/claims/${row.target_id}`} className="text-brand no-underline hover:underline">{row.target_label}</Link></>}</>}
            meta={`${shortDateTime(row.created_at)} · ${actorName(row)}`}><Change row={row} /></TimelineItem>
        ))}
      </ol>
    </section>
  );
}

// One step of a timeline: icon tile on a thin line, title, text, and time below.
export function TimelineItem({ type, title, meta, last, children }) {
  const { icon: Icon, tone } = CHANGE_ICON[type] ?? CHANGE_ICON.note;
  return (
    <li className={`relative flex gap-3 ${last ? '' : 'pb-5'}`}>
      {!last && <span aria-hidden="true" className="absolute left-[15px] top-8 bottom-0 w-0.5 bg-line-soft" />}
      <span className={`w-8 h-8 rounded-[10px] shrink-0 flex items-center justify-center ${tone}`}><Icon size={16} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 text-[13px] break-words">
        <p className="m-0 font-bold text-ink">{title}</p>
        <p className="m-0 mt-0.5 text-ink-3 line-clamp-2">{children}</p>
        <p className="m-0 mt-0.5 text-xs text-ink-2">{meta}</p>
      </div>
    </li>
  );
}
