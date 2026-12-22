import { AlertTriangle, CheckCircle2, Inbox, Loader, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { OverdueBadge, PriorityBadge } from '../components/Badges.jsx';
import KpiStrip from '../components/KpiStrip.jsx';
import t, { categoryName } from '../i18n/index.js';
import { shortDate, shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const m = t.myClaims;
const c = t.claims;

const SELECT_STYLE = {
  new: 'border-brand bg-brand-soft text-brand',
  in_progress: 'border-amber-600 bg-amber-50 text-amber-800',
  resolved: 'border-green-600 bg-green-50 text-green-800',
};

function DueCell({ row }) {
  if (row.status === 'resolved') return <span className="text-green-800">{c.autoClose} {shortDate(row.auto_close_at)}</span>;
  if (row.overdue) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="font-bold text-red-700">{shortDateTime(row.due_at)}</span><OverdueBadge />
      </span>
    );
  }
  return shortDateTime(row.due_at);
}

function StatusSelect({ row, busy, onChange }) {
  const options = [row.status, ...row.next_statuses];
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{m.statusOf(row.claim_number)}</span>
      <select value={row.status} disabled={busy} onChange={(e) => onChange(row, e.target.value)}
        className={`h-11 sm:h-9 min-w-[150px] border rounded-lg px-2.5 text-[13px] font-bold disabled:opacity-60 ${SELECT_STYLE[row.status]}`}>
        {options.map((value) => <option key={value} value={value}>{t.status[value]}</option>)}
      </select>
    </label>
  );
}

export default function MyClaims() {
  const api = useApi();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState(null);
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').trim();

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api(`/claims?${new URLSearchParams({ tab: 'active', ...(q ? { q } : {}) })}`, { signal: controller.signal })
      .then(setData)
      .catch((err) => { if (err.name !== 'AbortError') setError(c.loadFailed); });
    return () => controller.abort();
  }, [api, reload, q]);

  async function changeStatus(row, status) {
    setBusyId(row.id);
    setMessage(null);
    try {
      await api(`/claims/${row.id}/status`, { method: 'PATCH', body: { status } });
      setMessage({ ok: true, text: status === 'resolved' ? m.resolvedSaved(row.claim_number) : m.saved(row.claim_number, t.status[status]) });
      setReload((n) => n + 1); // refresh rows and the summary cards together
    } catch {
      setMessage({ ok: false, text: m.failed(row.claim_number) });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div>
        <h1 className="text-2xl leading-[1.4] font-bold">{m.title}</h1>
        <p className="mt-1 text-sm text-gray-600">{m.subtitle(user.name)}</p>
      </div>

      <KpiStrip columns="lg:grid-cols-4" items={[
        { key: 'new', label: m.cards.new, value: data ? data.counts.new : '–', icon: Inbox, tone: 'brand' },
        { key: 'in_progress', label: m.cards.in_progress, value: data ? data.counts.in_progress : '–', icon: Loader, tone: 'amber' },
        { key: 'overdue', label: m.cards.overdue, value: data ? data.counts.overdue : '–', icon: AlertTriangle, tone: 'red' },
        { key: 'resolved', label: m.cards.resolved, value: data ? data.counts.resolved : '–', icon: CheckCircle2, tone: 'green' },
      ]} />
      {q && (
        <p className="m-0 self-start inline-flex items-center gap-2 rounded-full bg-brand-soft text-brand-dark text-sm font-bold pl-3.5 pr-1 py-1">
          {c.search}: {q}
          <button type="button" aria-label={t.menu.close} onClick={() => setParams({})}
            className="w-8 h-8 rounded-full border-0 bg-transparent text-brand-dark flex items-center justify-center cursor-pointer hover:bg-white">
            <X size={16} aria-hidden="true" />
          </button>
        </p>
      )}

      <section className="bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0">
        <header className="px-4 sm:px-6 py-4 border-b border-gray-200">
          <h2 className="text-base font-bold">{m.tableTitle}</h2>
          <p className="text-xs text-gray-500">{m.tableHelp}</p>
        </header>
        {message && (
          <p role={message.ok ? 'status' : 'alert'}
            className={`mx-4 sm:mx-6 my-4 px-4 py-2.5 rounded-lg text-sm border ${message.ok ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
            {message.text}
          </p>
        )}
        <div className="relative overflow-x-auto">
          <table className="crm-table w-full min-w-[760px] border-separate border-spacing-0 text-sm text-left">
            <thead>
              <tr className="text-xs">
                {[c.claimNo, c.customer, c.category, c.priority, c.due, c.status].map((h) => (
                  <th key={h} scope="col" className="font-bold px-4 py-2.5 border-b border-gray-200 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data && !error && data.items.map((row) => (
                <tr key={row.id} className={row.overdue ? 'bg-[#fff7f7]' : ''}>
                  <th scope="row" className="px-4 py-2.5 border-b border-gray-100 font-medium whitespace-nowrap">
                    <Link to={`/claims/${row.id}`} className="text-brand hover:text-brand-dark no-underline">{row.claim_number}</Link>
                  </th>
                  <td className="px-4 py-2.5 border-b border-gray-100 whitespace-nowrap text-gray-700">{row.customer_name}</td>
                  <td className="px-4 py-2.5 border-b border-gray-100 whitespace-nowrap text-gray-700">{categoryName(row)}</td>
                  <td className="px-4 py-2.5 border-b border-gray-100"><PriorityBadge priority={row.priority} /></td>
                  <td className="px-4 py-2.5 border-b border-gray-100 whitespace-nowrap text-gray-700"><DueCell row={row} /></td>
                  <td className="px-4 py-2.5 border-b border-gray-100"><StatusSelect row={row} busy={busyId === row.id} onChange={changeStatus} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!data && !error && <p className="px-4 py-8 text-center text-sm text-gray-500">{t.loading}</p>}
        {error && (
          <p role="alert" className="px-4 py-8 text-center text-sm text-red-700">
            {error} <button type="button" onClick={() => setReload((n) => n + 1)} className="underline font-bold">{c.retry}</button>
          </p>
        )}
        {data && !error && data.items.length === 0 && <p className="px-4 py-8 text-center text-sm text-gray-500">{m.empty}</p>}
      </section>
      <p className="text-xs text-gray-600">{m.footnote}</p>
    </>
  );
}
