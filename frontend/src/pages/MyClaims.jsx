import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { OverdueBadge, PriorityBadge } from '../components/Badges.jsx';
import t, { categoryName } from '../i18n/index.js';
import { shortDate, shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const m = t.myClaims;
const c = t.claims;

const CARD_STYLE = {
  new: 'bg-white border-gray-200 [&>p:first-child]:text-gray-500 [&>p:last-child]:text-brand',
  in_progress: 'bg-white border-gray-200 [&>p:first-child]:text-gray-500 [&>p:last-child]:text-amber-800',
  overdue: 'bg-red-50 border-red-200 [&>p]:text-red-700',
  resolved: 'bg-white border-gray-200 [&>p:first-child]:text-gray-500 [&>p:last-child]:text-green-800',
};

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

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    api('/claims?tab=active', { signal: controller.signal })
      .then(setData)
      .catch((err) => { if (err.name !== 'AbortError') setError(c.loadFailed); });
    return () => controller.abort();
  }, [api, reload]);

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
        <h1 className="text-[22px] font-bold">{m.title}</h1>
        <p className="mt-1 text-sm text-gray-600">{m.subtitle(user.name)}</p>
      </div>

      <div className="flex flex-wrap gap-4">
        {['new', 'in_progress', 'overdue', 'resolved'].map((key) => (
          <div key={key} className={`flex-[1_1_140px] border rounded-xl px-5 py-4 ${CARD_STYLE[key]}`}>
            <p className="text-xs font-bold">{m.cards[key]}</p>
            <p className="mt-1.5 text-[28px] font-bold leading-tight">{data ? data.counts[key] : '–'}</p>
          </div>
        ))}
      </div>

      <section className="bg-white border border-gray-200 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] min-w-0">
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
          <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm text-left">
            <thead>
              <tr className="bg-slate-100 text-slate-600 text-xs">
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
