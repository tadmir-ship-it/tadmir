import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { OverdueBadge, PriorityBadge, StatusBadge } from '../components/Badges.jsx';
import t, { categoryName } from '../i18n/index.js';
import { request } from '../services/api.js';
import { shortDate, shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const c = t.claims;
const TABS = ['open', 'new', 'in_progress', 'resolved', 'closed', 'overdue'];
const selectClass = 'h-11 sm:h-10 border border-gray-300 rounded-lg px-2.5 font-normal bg-white text-gray-900';

function DueCell({ row }) {
  if (row.status === 'resolved') return <span className="text-green-800">{c.autoClose} {shortDate(row.auto_close_at)}</span>;
  if (row.status === 'closed') return <span className="text-gray-500">—</span>;
  if (row.overdue) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="font-bold text-red-700">{shortDateTime(row.due_at)}</span><OverdueBadge />
      </span>
    );
  }
  return shortDateTime(row.due_at);
}

export default function ClaimList() {
  const api = useApi();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'open';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [draft, setDraft] = useState({
    q: params.get('q') ?? '', priority: params.get('priority') ?? '',
    category_id: params.get('category_id') ?? '', assignee: params.get('assignee') ?? '',
  });
  const urlQ = params.get('q') ?? '';
  useEffect(() => { setDraft((d) => ({ ...d, q: urlQ })); }, [urlQ]); // header search fills the box
  const [categories, setCategories] = useState([]);
  const [staff, setStaff] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    request('/public/categories').then(setCategories).catch(() => {});
    api('/assignees').then(setStaff).catch(() => {});
  }, [api]);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    const query = new URLSearchParams(params);
    query.set('tab', tab);
    api(`/claims?${query}`, { signal: controller.signal })
      .then(setData)
      .catch((err) => { if (err.name !== 'AbortError') setError(c.loadFailed); });
    return () => controller.abort();
  }, [api, params, tab, reload]);

  function update(changes) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    setParams(next);
  }

  function applyFilters(event) {
    event.preventDefault();
    update({ ...draft, page: '' });
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const first = data && data.total ? (data.page - 1) * data.page_size + 1 : 0;
  const last = data ? Math.min(data.total, data.page * data.page_size) : 0;

  return (
    <>
      <div>
        <h1 className="text-2xl leading-[1.4] font-bold">{c.title}</h1>
        <p className="mt-1 text-sm text-gray-600">{c.subtitle}</p>
      </div>
      <section className="bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0">
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 px-4 sm:px-6 py-4 border-b border-gray-200 text-[13px]">
          <label className="flex-[2_1_240px] flex flex-col gap-1 text-gray-700 font-bold">{c.search}
            <input type="search" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder={c.searchPlaceholder}
              className="h-11 sm:h-10 box-border border border-gray-300 rounded-lg px-3 font-normal text-gray-900 text-base sm:text-[13px]" />
          </label>
          <label className="flex-[1_1_140px] flex flex-col gap-1 text-gray-700 font-bold">{c.priority}
            <select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })} className={selectClass}>
              <option value="">{c.all}</option>
              {['high', 'medium', 'low'].map((p) => <option key={p} value={p}>{t.priority[p]}</option>)}
            </select>
          </label>
          <label className="flex-[1_1_160px] flex flex-col gap-1 text-gray-700 font-bold">{c.category}
            <select value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })} className={selectClass}>
              <option value="">{c.all}</option>
              {categories.map((cat) => <option key={cat.id} value={cat.id}>{categoryName(cat)}</option>)}
            </select>
          </label>
          <label className="flex-[1_1_160px] flex flex-col gap-1 text-gray-700 font-bold">{c.assignedTo}
            <select value={draft.assignee} onChange={(e) => setDraft({ ...draft, assignee: e.target.value })} className={selectClass}>
              <option value="">{c.anyone}</option>
              <option value="unassigned">{c.unassigned}</option>
              {staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <button type="submit" className="h-11 sm:h-10 rounded-full bg-brand text-white px-[18px] font-bold hover:bg-brand-dark w-full sm:w-auto">{c.filter}</button>
        </form>

        <div role="tablist" aria-label={c.statusTabs} className="flex gap-1 px-3 border-b border-gray-200 overflow-x-auto overflow-y-hidden">
          {TABS.map((name) => {
            const selected = name === tab;
            const count = data?.counts?.[name];
            const overdue = name === 'overdue';
            return (
              <button key={name} type="button" role="tab" aria-selected={selected} onClick={() => update({ tab: name === 'open' ? '' : name, page: '' })}
                className={`-mb-px flex items-center gap-1.5 min-h-[44px] px-3.5 border-b-2 text-sm whitespace-nowrap ${
                  selected ? 'border-brand text-brand font-bold' : `border-transparent font-medium ${overdue ? 'text-red-700' : 'text-gray-600'}`}`}>
                {c.tabs[name]}
                {count > 0 && name !== 'closed' && (
                  <span className={`rounded-full px-2 text-xs leading-5 ${selected ? 'bg-brand-soft' : overdue ? 'bg-red-50' : 'bg-gray-100'}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative overflow-x-auto">
          <table className="crm-table w-full min-w-[880px] border-separate border-spacing-0 text-sm text-left">
            <thead>
              <tr className="text-xs">
                {[c.claimNo, c.customer, c.category, c.status, c.priority, c.assignedTo, c.submitted, c.due].map((h) => (
                  <th key={h} scope="col" className="font-bold px-4 py-2.5 border-b border-gray-200 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data && !error && data.items.map((row) => (
                <tr key={row.id} className={row.overdue ? 'bg-[#fff7f7]' : ''}>
                  <th scope="row" className="px-4 py-3 border-b border-gray-100 font-medium whitespace-nowrap">
                    <Link to={`/claims/${row.id}`} className="text-brand hover:text-brand-dark no-underline">{row.claim_number}</Link>
                  </th>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700">{row.customer_name}</td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700">{categoryName(row)}</td>
                  <td className="px-4 py-3 border-b border-gray-100"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3 border-b border-gray-100"><PriorityBadge priority={row.priority} /></td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700">
                    {row.assignee ? row.assignee.name : <span className="text-gray-500">{c.unassigned}</span>}
                  </td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700">{shortDateTime(row.submitted_at)}</td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700"><DueCell row={row} /></td>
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
        {data && !error && data.items.length === 0 && <p className="px-4 py-8 text-center text-sm text-gray-500">{c.empty}</p>}

        <footer className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-gray-200 text-[13px] text-gray-600">
          <span>{data ? c.showing(first, last, data.total, c.tabs[tab]) : ''}</span>
          {pages > 1 && (
            <nav aria-label={c.pages} className="flex flex-wrap gap-1">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => update({ page: n === 1 ? '' : String(n) })}
                  className={`min-w-[40px] h-10 rounded-full border ${n === page ? 'border-brand bg-brand-soft text-brand font-bold' : 'border-gray-300 bg-white text-gray-700'}`}>
                  {n}
                </button>
              ))}
            </nav>
          )}
        </footer>
      </section>
      <p className="text-xs text-gray-600">{c.overdueNote}</p>
    </>
  );
}
