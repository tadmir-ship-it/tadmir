import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import t from '../i18n/index.js';
import { shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const g = t.modifiedLog;
const selectClass = 'h-11 sm:h-10 border border-gray-300 rounded-lg px-2.5 font-normal bg-white text-gray-900';
const TYPES = ['new_claim', 'assignment', 'priority', 'status', 'note', 'staff_account', 'category'];

// The chosen calendar day in the browser's time zone, as a UTC range for the API.
function dayRange(day) {
  const start = new Date(`${day}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

function actorName(row) {
  if (row.actor_type === 'system') return g.system;
  if (row.actor_type === 'customer') return g.customer;
  return row.actor?.name ?? g.deletedUser;
}

function Target({ row }) {
  if (row.target_type === 'claim') {
    return row.target_label ? <Link to={`/claims/${row.target_id}`} className="text-brand hover:text-brand-dark no-underline font-medium">{row.target_label}</Link> : '—';
  }
  if (row.target_type === 'user') return <Link to="/settings" className="text-brand hover:text-brand-dark no-underline">{row.target_label ?? g.deletedUser}</Link>;
  return <Link to="/settings" className="text-brand hover:text-brand-dark no-underline">{g.categoryTarget}</Link>;
}

// "In progress → **Resolved**" for value changes; the stored summary for everything else.
function Change({ row }) {
  if (['status', 'priority', 'assignment'].includes(row.change_type) && row.after) {
    const auto = row.actor_type === 'system' ? ` ${g.autoClose}` : '';
    return <>{t.label(row.before) ?? g.unassigned} → <strong>{t.label(row.after)}</strong>{auto}</>;
  }
  if (row.change_type === 'note' && row.after) return <span className="break-words">{g.noteAdded(row.after)}</span>;
  const text = row.summary.replace(/^CLM-\d{4}-\d+: /, '');
  return <span className="break-words">{g.summary(text)}</span>;
}

export default function ModifiedLog() {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const [draft, setDraft] = useState({ q: params.get('q') ?? '', type: params.get('type') ?? '', actor: params.get('actor') ?? '', day: params.get('day') ?? '' });
  const [people, setPeople] = useState([]);
  const [rows, setRows] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => { api('/staff').then(setPeople).catch(() => {}); }, [api]);

  function query(beforeId) {
    const q = new URLSearchParams();
    if (params.get('q')) q.set('q', params.get('q'));
    if (params.get('type')) q.set('change_type', params.get('type'));
    if (params.get('actor')) q.set('actor', params.get('actor'));
    if (params.get('day')) { const r = dayRange(params.get('day')); q.set('from', r.from); q.set('to', r.to); }
    if (beforeId) q.set('before_id', beforeId);
    return `/change-logs?${q}`;
  }

  useEffect(() => {
    const controller = new AbortController();
    setRows(null);
    setError('');
    api(query(), { signal: controller.signal })
      .then((data) => { setRows(data.items); setHasMore(data.has_more); })
      .catch((err) => { if (err.name !== 'AbortError') setError(g.loadFailed); });
    return () => controller.abort();
    // query() only reads params
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, params, reload]);

  async function loadOlder() {
    setLoadingMore(true);
    try {
      const data = await api(query(rows[rows.length - 1].id));
      setRows([...rows, ...data.items]);
      setHasMore(data.has_more);
    } catch {
      setError(g.loadFailed);
    } finally {
      setLoadingMore(false);
    }
  }

  function apply(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(draft)) if (value.trim()) next.set(key, value.trim());
    setParams(next);
  }

  return (
    <>
      <div>
        <h1 className="text-2xl leading-[1.4] font-bold">{g.title}</h1>
        <p className="mt-1 text-sm text-gray-600">{g.subtitle}</p>
      </div>
      <section className="bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0">
        <form onSubmit={apply} className="flex flex-wrap items-end gap-3 px-4 sm:px-6 py-4 border-b border-gray-200 text-[13px]">
          <label className="flex-[2_1_220px] flex flex-col gap-1 text-gray-700 font-bold">{g.search}
            <input type="search" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder={g.searchPlaceholder} maxLength={100}
              className="h-11 sm:h-10 box-border border border-gray-300 rounded-lg px-3 font-normal text-gray-900 text-base sm:text-[13px]" />
          </label>
          <label className="flex-[1_1_150px] flex flex-col gap-1 text-gray-700 font-bold">{g.type}
            <select value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value })} className={selectClass}>
              <option value="">{t.claims.all}</option>
              {TYPES.map((type) => <option key={type} value={type}>{g.types[type]}</option>)}
            </select>
          </label>
          <label className="flex-[1_1_150px] flex flex-col gap-1 text-gray-700 font-bold">{g.changedBy}
            <select value={draft.actor} onChange={(e) => setDraft({ ...draft, actor: e.target.value })} className={selectClass}>
              <option value="">{t.claims.anyone}</option>
              <option value="system">{g.system}</option>
              <option value="customer">{g.customer}</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="flex-[1_1_150px] flex flex-col gap-1 text-gray-700 font-bold">{g.date}
            <input type="date" value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })}
              className="h-11 sm:h-10 box-border border border-gray-300 rounded-lg px-3 font-normal text-gray-900 bg-white" />
          </label>
          <button type="submit" className="h-11 sm:h-10 rounded-full bg-brand text-white px-[18px] font-bold hover:bg-brand-dark w-full sm:w-auto">{t.claims.filter}</button>
        </form>
        <div className="relative overflow-x-auto">
          <table className="crm-table w-full min-w-[820px] border-separate border-spacing-0 text-sm text-left">
            <thead>
              <tr className="text-xs">
                {[g.time, g.changedBy, g.target, g.type, g.change].map((h) => <th key={h} scope="col" className="font-bold px-4 py-2.5 border-b border-gray-200 whitespace-nowrap">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows && rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700">{shortDateTime(row.created_at)}</td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700">{actorName(row)}</td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap"><Target row={row} /></td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700">{g.types[row.change_type]}</td>
                  <td className="px-4 py-3 border-b border-gray-100 text-gray-700 min-w-[280px]"><Change row={row} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows && !error && <p className="px-4 py-8 text-center text-sm text-gray-500">{t.loading}</p>}
        {error && <p role="alert" className="px-4 py-8 text-center text-sm text-red-700">{error} <button type="button" onClick={() => setReload((n) => n + 1)} className="underline font-bold">{t.claims.retry}</button></p>}
        {rows && !error && rows.length === 0 && <p className="px-4 py-8 text-center text-sm text-gray-500">{g.empty}</p>}
        {rows && rows.length > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-gray-200 text-[13px] text-gray-600">
            <span>{g.showing(rows.length)}</span>
            {hasMore && (
              <button type="button" onClick={loadOlder} disabled={loadingMore}
                className="min-h-[40px] px-4 rounded-full border-[1.5px] border-line-strong bg-white text-gray-700 font-bold hover:bg-gray-50 disabled:opacity-50 w-full sm:w-auto">
                {loadingMore ? t.loading : g.loadOlder}
              </button>
            )}
          </footer>
        )}
      </section>
    </>
  );
}
