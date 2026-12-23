import { Activity, ArrowRight, PieChart, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import t from '../i18n/index.js';
import { shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';
import Avatar from './Avatar.jsx';
import CardHeader from './CardHeader.jsx';
import { CHANGE_ICON, Change, actorName } from './ChangeText.jsx';
import { CountChip, card } from './DashboardParts.jsx';

const d = t.dashboard;
const RADIUS = 42;
const ROUND = 2 * Math.PI * RADIUS;

// Ring chart of the claims by status. Pointing at a slice or a list row highlights both and shows its number in the
// middle; a click opens the claim list with that status. `parts`: [{ key, label, value, color }].
export function ClaimsByStatus({ parts }) {
  const navigate = useNavigate();
  const [active, setActive] = useState(null);
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const share = (p) => (total ? Math.round((p.value / total) * 100) : 0);
  const shown = parts.find((p) => p.key === active);
  const link = (p) => `/claims?tab=${p.key}`;
  let start = 0;
  return (
    <section className={`flex-[1_1_300px] ${card}`}>
      <CardHeader icon={PieChart} tone="bg-brand-soft text-brand" title={d.statusTitle} help={d.statusHelp} right={<CountChip>{d.total(total)}</CountChip>} />
      <div className="px-4 sm:px-6 py-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
        <div className="relative w-[136px] h-[136px] shrink-0" aria-hidden="true">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="#F1F3F4" strokeWidth="12" />
            {parts.filter((p) => p.value > 0).map((p) => {
              const length = (p.value / total) * ROUND;
              const offset = -start;
              start += length;
              return (
                <circle key={p.key} data-status={p.key} cx="50" cy="50" r={RADIUS} fill="none" stroke={p.color} className="cursor-pointer"
                  strokeWidth={active === p.key ? 16 : 12} opacity={active && active !== p.key ? 0.35 : 1}
                  strokeDasharray={`${length} ${ROUND - length}`} strokeDashoffset={offset}
                  onPointerEnter={() => setActive(p.key)} onPointerLeave={() => setActive(null)} onClick={() => navigate(link(p))} />
              );
            })}
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center leading-tight pointer-events-none">
            <span className="text-[28px] font-bold tabular-nums">{shown ? shown.value : total}</span>
            <span className="text-[11.5px] text-ink-2">{shown ? `${shown.label} ${share(shown)}%` : d.ringCaption}</span>
          </span>
        </div>
        <ul className="flex-[1_1_150px] min-w-0 flex flex-col list-none p-0 m-0">
          {parts.map((p) => (
            <li key={p.key}>
              <Link to={link(p)} onPointerEnter={() => setActive(p.key)} onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(p.key)} onBlur={() => setActive(null)}
                className={`flex items-center gap-2 min-h-[34px] px-2 -mx-2 rounded-lg text-[13px] min-w-0 no-underline text-inherit ${active === p.key ? 'bg-[#F1F4F9]' : ''}`}>
                <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color }} />
                <span className="text-ink-3 truncate">{p.label}</span>
                <span className="ml-auto font-bold tabular-nums">{p.value}</span>
                <span className="w-9 text-right text-[11.5px] text-ink-2 tabular-nums">{share(p)}%</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function PanelLink({ to, children }) {
  return (
    <Link to={to} className="shrink-0 inline-flex items-center gap-1 min-h-[36px] text-[13px] font-bold text-brand no-underline hover:underline">
      {children}<ArrowRight size={15} aria-hidden="true" />
    </Link>
  );
}

// `refresh`: change it to load the data again; the old data stays on screen meanwhile.
function usePanel(path, refresh) {
  const api = useApi();
  const [state, setState] = useState({ data: null, failed: false });
  useEffect(() => {
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then((data) => setState({ data, failed: false }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ data: null, failed: true }); });
    return () => controller.abort();
  }, [api, path, refresh]);
  return state;
}

function PanelText({ failed, children }) {
  return <p role={failed ? 'alert' : undefined} className={`m-0 px-6 py-8 text-center text-[13px] ${failed ? 'text-red-700' : 'text-ink-2'}`}>{children}</p>;
}

// Open claims per active staff member; the red part of the bar is overdue.
export function TeamWorkload({ refresh }) {
  const { data, failed } = usePanel('/staff', refresh);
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
export function RecentActivity({ refresh }) {
  const { data, failed } = usePanel('/change-logs', refresh);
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
