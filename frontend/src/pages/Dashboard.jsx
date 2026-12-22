import { AlertTriangle, History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PriorityBadge } from '../components/Badges.jsx';
import t, { categoryName } from '../i18n/index.js';
import { averageText, fullDateTime, spanText } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const d = t.dashboard;
const card = 'bg-white border border-gray-200 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] min-w-0';
const th = 'font-bold px-4 py-2.5 border-b border-gray-200 whitespace-nowrap';
const td = 'px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700';

function Kpi({ to, label, value, unit, note, tone = 'text-gray-900', danger = false }) {
  return (
    <Link to={to} className={`flex-[1_1_160px] block no-underline border rounded-xl px-5 py-4 hover:border-brand ${danger ? 'bg-red-50 border-red-200' : 'bg-white border-gray-200'}`}>
      <p className={`text-xs font-bold ${danger ? 'text-red-700' : 'text-gray-500'}`}>{label}</p>
      <p className={`mt-1.5 text-[28px] font-bold leading-tight ${tone}`}>{value}{unit && <span className="text-base ml-1">{unit}</span>}</p>
      <p className="mt-1 text-xs text-gray-500">{note}</p>
    </Link>
  );
}

function Table({ headers, children }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm text-left">
        <thead><tr className="bg-slate-100 text-slate-600 text-xs">{headers.map((h, i) => <th key={i} scope="col" className={th}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function ClaimLink({ row }) {
  return (
    <th scope="row" className="px-4 py-3 border-b border-gray-100 font-medium whitespace-nowrap">
      <Link to={`/claims/${row.id}`} className="text-brand hover:text-brand-dark no-underline">{row.claim_number}</Link>
    </th>
  );
}

export default function Dashboard() {
  const api = useApi();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    setError('');
    api('/dashboard').then(setData).catch(() => setError(d.loadFailed));
  }, [api, reload]);

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-[22px] font-bold">{d.title}</h1>
        <p className="mt-1 text-sm text-gray-600">{data ? d.subtitle(fullDateTime(data.generated_at)) : d.subtitleLoading}</p>
      </div>
      <div className="flex flex-wrap gap-2 w-full sm:w-auto">
        <Link to="/modified-log" className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg border border-brand bg-white text-brand text-sm font-bold no-underline hover:bg-brand-soft">
          <History size={18} aria-hidden="true" />{d.modified}
        </Link>
        <Link to="/claims" className="flex-1 sm:flex-none inline-flex items-center justify-center min-h-[44px] px-4 rounded-lg bg-brand text-white text-sm font-bold no-underline hover:bg-brand-dark">
          {d.viewAll}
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

  return (
    <>
      {header}
      <div className="flex flex-wrap gap-4">
        <Kpi to="/claims?tab=new" label={t.status.new} value={data.counts.new} tone="text-brand" note={d.waitingNote(data.waiting_for_assignment)} />
        <Kpi to="/claims?tab=in_progress" label={t.status.in_progress} value={data.counts.in_progress} tone="text-amber-800" note={d.staffNote(data.staff_in_progress)} />
        <Kpi to="/claims?tab=resolved" label={t.status.resolved} value={data.counts.resolved} tone="text-green-800" note={d.resolvedNote} />
        <Kpi to="/claims?tab=closed" label={t.status.closed} value={data.counts.closed} tone="text-slate-700" note={d.closedNote} />
        <Kpi to="/claims?tab=overdue" label={d.overdue} value={data.counts.overdue} tone="text-red-700" note={d.overdueNote} danger />
        <Kpi to="/claims?tab=resolved" label={d.average} value={average ? average.value : '—'} unit={average ? d.units[average.unit] : ''}
          note={d.averageNote(data.resolved_count)} />
      </div>

      <div className="flex flex-wrap gap-5 items-start">
        <section className={`flex-[999_1_560px] ${card}`}>
          <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-gray-200">
            <span className="w-9 h-9 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0"><AlertTriangle size={18} aria-hidden="true" /></span>
            <div>
              <h2 className="text-base font-bold">{d.overdueTitle}</h2>
              <p className="text-xs text-gray-500">{d.overdueHelp}</p>
            </div>
          </header>
          {data.overdue.length === 0 ? <p className="px-4 sm:px-6 py-8 text-center text-sm text-gray-500">{d.noOverdue}</p> : (
            <Table headers={[t.claims.claimNo, t.claims.customer, t.claims.category, t.claims.priority, t.claims.assignedTo, d.overdueBy]}>
              {data.overdue.map((row) => (
                <tr key={row.id}>
                  <ClaimLink row={row} />
                  <td className={td}>{row.customer_name}</td>
                  <td className={td}>{categoryName(row)}</td>
                  <td className={td}><PriorityBadge priority={row.priority} /></td>
                  <td className={td}>{row.assignee ? row.assignee.name : <span className="text-gray-500">{t.claims.unassigned}</span>}</td>
                  <td className={td}><span className="font-bold text-red-700">{spanText(now - new Date(row.due_at).getTime())}</span></td>
                </tr>
              ))}
            </Table>
          )}
        </section>

        <section className={`flex-[1_1_320px] ${card}`}>
          <header className="px-4 sm:px-6 py-4 border-b border-gray-200">
            <h2 className="text-base font-bold">{d.byCategory}</h2>
            <p className="text-xs text-gray-500">{d.byCategoryHelp}</p>
          </header>
          {data.by_category.length === 0 ? <p className="px-4 sm:px-6 py-8 text-center text-sm text-gray-500">{d.noClaims}</p> : (
            <ul className="px-4 sm:px-6 py-5 flex flex-col gap-3.5 list-none">
              {data.by_category.map((c) => (
                <li key={c.name}>
                  <div className="flex justify-between gap-3 text-sm"><span className="text-gray-700 min-w-0 break-words">{categoryName(c)}</span><span className="font-bold">{c.count}</span></div>
                  <div className="mt-1.5 h-2 rounded-full bg-brand-soft" aria-hidden="true">
                    <div className="h-2 rounded-full bg-brand" style={{ width: `${Math.round((c.count / maxCategory) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={card}>
        <header className="px-4 sm:px-6 py-4 border-b border-gray-200">
          <h2 className="text-base font-bold">{d.waitingTitle}</h2>
          <p className="text-xs text-gray-500">{d.waitingHelp}</p>
        </header>
        {data.waiting.length === 0 ? <p className="px-4 sm:px-6 py-8 text-center text-sm text-gray-500">{d.noWaiting}</p> : (
          <Table headers={[t.claims.claimNo, t.claims.customer, t.claims.category, t.claims.submitted, d.timeLeft, <span key="a" className="sr-only">{d.assign}</span>]}>
            {data.waiting.map((row) => {
              const left = new Date(row.due_at).getTime() - now;
              return (
                <tr key={row.id}>
                  <ClaimLink row={row} />
                  <td className={td}>{row.customer_name}</td>
                  <td className={td}>{categoryName(row)}</td>
                  <td className={td}>{fullDateTime(row.submitted_at)}</td>
                  <td className={td}>{left > 0 ? spanText(left) : <span className="font-bold text-red-700">{d.overdueFor(spanText(-left))}</span>}</td>
                  <td className={td}>
                    <Link to={`/claims/${row.id}`} className="inline-flex items-center min-h-[36px] px-3.5 rounded-lg border border-brand text-brand text-[13px] font-bold no-underline hover:bg-brand-soft">{d.assign}</Link>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </section>
    </>
  );
}
