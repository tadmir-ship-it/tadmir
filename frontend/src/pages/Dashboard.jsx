import {
  AlertTriangle, Archive, ArrowRight, CheckCircle2, History, Inbox, Loader, PieChart, Tags, Timer, UserPlus,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { PriorityBadge } from '../components/Badges.jsx';
import KpiStrip from '../components/KpiStrip.jsx';
import t, { categoryName } from '../i18n/index.js';
import { averageText, fullDateTime, spanText } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const d = t.dashboard;
const card = 'bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0';
const th = 'font-bold px-4 py-2.5 border-b border-gray-200 whitespace-nowrap';
const td = 'px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700';
const HOUR = 3600000;

// Colours for the category bars and the status bar (brand first, then the artifact's accent colours).
const PALETTE = ['#0A3ECC', '#3949C8', '#00838F', '#E37400', '#137333', '#C5221F', '#80868B'];
const STATUS = [
  { key: 'new', color: '#0A3ECC' },
  { key: 'in_progress', color: '#F29900' },
  { key: 'resolved', color: '#1E8E3E' },
  { key: 'closed', color: '#9AA0A6' },
];

function Table({ headers, children }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="crm-table w-full min-w-[640px] border-separate border-spacing-0 text-sm text-left">
        <thead><tr className="text-xs">{headers.map((h, i) => <th key={i} scope="col" className={th}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function ClaimLink({ row }) {
  return (
    <th scope="row" className="px-4 py-3 border-b border-gray-100 font-medium whitespace-nowrap">
      <Link to={`/claims/${row.id}`} className="text-brand hover:text-brand-dark font-bold no-underline">{row.claim_number}</Link>
    </th>
  );
}

// Card header in one style everywhere: icon tile, title, help text and an optional chip / link on the right.
function CardHeader({ icon: Icon, tone, title, help, right }) {
  return (
    <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-line-soft">
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}><Icon size={19} aria-hidden="true" /></span>
      <div className="flex-1 min-w-0">
        <h2 className="text-base font-bold leading-snug">{title}</h2>
        <p className="text-xs text-ink-2 mt-0.5">{help}</p>
      </div>
      {right}
    </header>
  );
}

function CountChip({ children, tone = 'bg-brand-soft text-brand-dark' }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${tone}`}>{children}</span>;
}

function Empty({ icon: Icon, tone, title, text }) {
  return (
    <div className="px-6 py-10 flex flex-col items-center text-center gap-2">
      <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${tone}`}><Icon size={22} aria-hidden="true" /></span>
      {title && <p className="m-0 text-sm font-bold text-ink">{title}</p>}
      <p className="m-0 text-[13px] text-ink-2 max-w-[360px]">{text}</p>
    </div>
  );
}

function Initials({ name }) {
  const letters = (name || '?').trim().split(/\s+/).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase();
  return <span aria-hidden="true" className="w-7 h-7 shrink-0 rounded-full bg-[#EEF0FD] text-[#3949C8] text-[11px] font-bold flex items-center justify-center">{letters}</span>;
}

// Time left before the limit as a coloured pill: red when overdue, amber under 24 hours, green otherwise.
function TimeLeft({ ms }) {
  const tone = ms <= 0 ? 'bg-[#FCE8E6] text-[#C5221F]' : ms < 24 * HOUR ? 'bg-[#FEF7E0] text-[#A35200]' : 'bg-[#E6F4EA] text-[#137333]';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>
      <Timer size={13} aria-hidden="true" />{ms > 0 ? spanText(ms) : d.overdueFor(spanText(-ms))}
    </span>
  );
}

function greeting(name) {
  const hour = new Date().getHours();
  if (hour < 11) return d.greeting.morning(name);
  if (hour < 18) return d.greeting.afternoon(name);
  return d.greeting.evening(name);
}

export default function Dashboard() {
  const api = useApi();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setError('');
    api('/dashboard').then(setData).catch(() => setError(d.loadFailed));
  }, [api, reload]);

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="m-0 text-[13px] font-bold text-brand">{user ? greeting(user.name) : d.title}</p>
        <h1 className="text-2xl leading-[1.4] font-bold">{d.title}</h1>
        <p className="mt-1 text-sm text-ink-2">
          {data
            ? <>{d.subtitle(fullDateTime(data.generated_at))}<span className="hidden md:inline"> · {d.summary(data.counts.new + data.counts.in_progress, data.counts.overdue, data.waiting_for_assignment)}</span></>
            : d.subtitleLoading}
        </p>
      </div>
      <div className="flex flex-wrap gap-2 w-full sm:w-auto">
        <Link to="/modified-log" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-full border-[1.5px] border-line-strong bg-white text-ink-3 text-sm font-bold no-underline hover:bg-[#F3F6FC] hover:text-brand">
          <History size={18} aria-hidden="true" />{d.modified}
        </Link>
        <Link to="/claims" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-full bg-[linear-gradient(135deg,#0A3ECC,#3949C8)] text-white text-sm font-bold no-underline shadow-[0_2px_4px_rgba(10,62,204,0.25),0_8px_18px_rgba(10,62,204,0.2)] hover:brightness-110">
          {d.viewAll}<ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );

  if (error) {
    return (
      <>{header}
        <p role="alert" className="text-red-700 text-sm">{error} <button type="button" onClick={() => setReload((n) => n + 1)} className="underline font-bold">{t.claims.retry}</button></p>
      </>
    );
  }
  if (!data) return <>{header}<p className="text-sm text-gray-600">{t.loading}</p></>;

  const now = Date.now();
  const average = averageText(data.average_resolution_hours);
  const maxCategory = Math.max(1, ...data.by_category.map((c) => c.count));
  const categoryTotal = data.by_category.reduce((sum, c) => sum + c.count, 0);
  const statusTotal = STATUS.reduce((sum, s) => sum + (data.counts[s.key] || 0), 0);

  return (
    <>
      {header}
      <KpiStrip items={[
        { key: 'new', to: '/claims?tab=new', label: t.status.new, value: data.counts.new, note: d.waitingNote(data.waiting_for_assignment), icon: Inbox, tone: 'brand' },
        { key: 'progress', to: '/claims?tab=in_progress', label: t.status.in_progress, value: data.counts.in_progress, note: d.staffNote(data.staff_in_progress), icon: Loader, tone: 'amber' },
        { key: 'resolved', to: '/claims?tab=resolved', label: t.status.resolved, value: data.counts.resolved, note: d.resolvedNote, icon: CheckCircle2, tone: 'green' },
        { key: 'closed', to: '/claims?tab=closed', label: t.status.closed, value: data.counts.closed, note: d.closedNote, icon: Archive, tone: 'slate' },
        { key: 'overdue', to: '/claims?tab=overdue', label: d.overdue, value: data.counts.overdue, note: d.overdueNote, icon: AlertTriangle, tone: 'red' },
        { key: 'average', to: '/claims?tab=resolved', label: d.average, value: average ? average.value : '—', unit: average ? d.units[average.unit] : '',
          note: d.averageNote(data.resolved_count), icon: Timer, tone: 'cyan' },
      ]} />

      <div className="flex flex-wrap gap-5 items-stretch">
        <section className={`flex-[999_1_560px] flex flex-col ${card}`}>
          <CardHeader icon={AlertTriangle} tone="bg-[#FCE8E6] text-[#C5221F]" title={d.overdueTitle} help={d.overdueHelp}
            right={data.overdue.length > 0
              ? <CountChip tone="bg-[#FCE8E6] text-[#C5221F]">{d.count(data.overdue.length)}</CountChip>
              : <CountChip tone="bg-[#E6F4EA] text-[#137333]">{d.allClear}</CountChip>} />
          {data.overdue.length === 0
            ? <div className="flex-1 flex items-center justify-center"><Empty icon={CheckCircle2} tone="bg-[#E6F4EA] text-[#137333]" title={d.allClear} text={d.noOverdue} /></div>
            : (
              <Table headers={[t.claims.claimNo, t.claims.customer, t.claims.category, t.claims.priority, t.claims.assignedTo, d.overdueBy]}>
                {data.overdue.map((row) => (
                  <tr key={row.id}>
                    <ClaimLink row={row} />
                    <td className={td}>{row.customer_name}</td>
                    <td className={td}>{categoryName(row)}</td>
                    <td className={td}><PriorityBadge priority={row.priority} /></td>
                    <td className={td}>
                      {row.assignee
                        ? <span className="inline-flex items-center gap-2"><Initials name={row.assignee.name} />{row.assignee.name}</span>
                        : <span className="text-gray-500">{t.claims.unassigned}</span>}
                    </td>
                    <td className={td}>
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold bg-[#FCE8E6] text-[#C5221F]">
                        <Timer size={13} aria-hidden="true" />{spanText(now - new Date(row.due_at).getTime())}
                      </span>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
        </section>

        <div className="flex-[1_1_320px] min-w-0 flex flex-col gap-5">
          <section className={card}>
            <CardHeader icon={PieChart} tone="bg-brand-soft text-brand" title={d.statusTitle} help={d.statusHelp}
              right={<CountChip>{d.total(statusTotal)}</CountChip>} />
            <div className="px-4 sm:px-6 py-5">
              <div className="flex h-3 rounded-full overflow-hidden bg-[#F1F3F4]" role="img"
                aria-label={STATUS.map((s) => `${t.status[s.key]} ${data.counts[s.key] || 0}`).join(', ')}>
                {statusTotal > 0 && STATUS.map((s) => (data.counts[s.key] ? (
                  <span key={s.key} style={{ width: `${(data.counts[s.key] / statusTotal) * 100}%`, background: s.color }} className="h-full first:rounded-l-full last:rounded-r-full" />
                ) : null))}
              </div>
              <ul className="mt-4 flex flex-col gap-2.5 list-none p-0 m-0">
                {STATUS.map((s) => {
                  const n = data.counts[s.key] || 0;
                  return (
                    <li key={s.key} className="flex items-center gap-2 text-[13px] min-w-0">
                      <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
                      <span className="text-ink-3 truncate">{t.status[s.key]}</span>
                      <span className="ml-auto font-bold tabular-nums">{n}</span>
                      <span className="w-9 text-right text-[11.5px] text-ink-2 tabular-nums">{statusTotal ? Math.round((n / statusTotal) * 100) : 0}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          <section className={card}>
            <CardHeader icon={Tags} tone="bg-[#EEF0FD] text-[#3949C8]" title={d.byCategory} help={d.byCategoryHelp}
              right={categoryTotal > 0 ? <CountChip>{d.total(categoryTotal)}</CountChip> : null} />
            {data.by_category.length === 0 ? <Empty icon={Tags} tone="bg-[#F1F3F4] text-ink-2" text={d.noClaims} /> : (
              <ul className="px-4 sm:px-6 py-5 flex flex-col gap-4 list-none m-0">
                {data.by_category.map((c, i) => {
                  const color = PALETTE[i % PALETTE.length];
                  return (
                    <li key={c.name}>
                      <div className="flex items-center gap-2 text-sm">
                        <span aria-hidden="true" className="w-2.5 h-2.5 rounded-[3px] shrink-0" style={{ background: color }} />
                        <span className="text-ink-3 min-w-0 break-words flex-1">{categoryName(c)}</span>
                        <span className="font-bold tabular-nums">{c.count}</span>
                        <span className="w-9 text-right text-[11.5px] text-ink-2 tabular-nums">{Math.round((c.count / categoryTotal) * 100)}%</span>
                      </div>
                      <div className="mt-1.5 h-2 rounded-full bg-[#F1F3F4]" aria-hidden="true">
                        <div className="h-2 rounded-full" style={{ width: `${Math.round((c.count / maxCategory) * 100)}%`, background: color }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className={card}>
        <CardHeader icon={UserPlus} tone="bg-brand-soft text-brand" title={d.waitingTitle} help={d.waitingHelp}
          right={data.waiting.length > 0 ? <CountChip>{d.count(data.waiting.length)}</CountChip> : null} />
        {data.waiting.length === 0 ? <Empty icon={CheckCircle2} tone="bg-[#E6F4EA] text-[#137333]" title={d.allClear} text={d.noWaiting} /> : (
          <Table headers={[t.claims.claimNo, t.claims.customer, t.claims.category, t.claims.submitted, d.timeLeft, <span key="a" className="sr-only">{d.assign}</span>]}>
            {data.waiting.map((row) => (
              <tr key={row.id}>
                <ClaimLink row={row} />
                <td className={td}><span className="inline-flex items-center gap-2"><Initials name={row.customer_name} />{row.customer_name}</span></td>
                <td className={td}>{categoryName(row)}</td>
                <td className={td}>{fullDateTime(row.submitted_at)}</td>
                <td className={td}><TimeLeft ms={new Date(row.due_at).getTime() - now} /></td>
                <td className={`${td} text-right`}>
                  <Link to={`/claims/${row.id}`} className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-full bg-brand text-white text-[13px] font-bold no-underline hover:bg-brand-dark">
                    <UserPlus size={15} aria-hidden="true" />{d.assign}
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </section>
    </>
  );
}
