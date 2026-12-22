import {
  AlertTriangle, ChevronLeft, ChevronRight, Filter, Inbox, Info, Search, Tags, Timer, UserRound, X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Avatar from '../components/Avatar.jsx';
import { PriorityBadge, StatusBadge } from '../components/Badges.jsx';
import t, { categoryName } from '../i18n/index.js';
import { request } from '../services/api.js';
import { shortDate, shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const c = t.claims;
const TABS = ['open', 'new', 'in_progress', 'resolved', 'closed', 'overdue'];
const FILTERS = ['q', 'priority', 'category_id', 'assignee'];
const field = 'w-full h-11 sm:h-10 box-border rounded-xl border-[1.5px] border-line-strong bg-white text-ink text-base sm:text-[13px] font-normal focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand-soft';
const label = 'flex flex-col gap-1.5 text-[12px] font-bold text-ink-3';
const td = 'px-4 py-3 border-b border-gray-100 whitespace-nowrap text-ink-3';

// Select with a small icon on the left, matching the search box.
function IconSelect({ icon: Icon, children, ...props }) {
  return (
    <span className="relative block">
      <Icon size={15} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[#80868B] pointer-events-none" />
      <select {...props} className={`${field} pl-9 pr-2.5`}>{children}</select>
    </span>
  );
}

function DueCell({ row }) {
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

export default function ClaimList() {
  const api = useApi();
  const navigate = useNavigate();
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

  const filtered = FILTERS.some((key) => params.get(key));
  function clearFilters() {
    setDraft({ q: '', priority: '', category_id: '', assignee: '' });
    update({ q: '', priority: '', category_id: '', assignee: '', page: '' });
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const first = data && data.total ? (data.page - 1) * data.page_size + 1 : 0;
  const last = data ? Math.min(data.total, data.page * data.page_size) : 0;
  const goTo = (n) => update({ page: n === 1 ? '' : String(n) });
  const pageButton = 'min-w-[40px] h-10 rounded-full border-[1.5px] flex items-center justify-center text-[13px] disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl leading-[1.4] font-bold">{c.title}</h1>
          <p className="mt-1 text-sm text-ink-2">{c.subtitle}</p>
        </div>
        {data?.counts && (
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-line px-3 py-1.5 text-[13px] font-bold text-brand-dark shadow-[0_1px_2px_rgba(60,64,67,0.06)]">
              <Inbox size={15} aria-hidden="true" />{c.openCount(data.counts.open ?? 0)}
            </span>
            <button type="button" onClick={() => update({ tab: 'overdue', page: '' })}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE8E6] border border-[#F6C6C2] px-3 py-1.5 text-[13px] font-bold text-[#C5221F] cursor-pointer hover:bg-[#F9DAD7]">
              <AlertTriangle size={15} aria-hidden="true" />{c.overdueCount(data.counts.overdue ?? 0)}
            </button>
          </div>
        )}
      </div>

      <section className="bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0">
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3 px-4 sm:px-6 py-4 bg-[#FAFBFE] border-b border-line-soft">
          <label className={`flex-[2_1_260px] ${label}`}>{c.search}
            <span className="relative block">
              <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-[#80868B] pointer-events-none" />
              <input type="search" value={draft.q} onChange={(e) => setDraft({ ...draft, q: e.target.value })} placeholder={c.searchPlaceholder}
                className={`${field} pl-9 pr-3 placeholder:text-[#9AA0A6]`} />
            </span>
          </label>
          <label className={`flex-[1_1_140px] ${label}`}>{c.priority}
            <IconSelect icon={AlertTriangle} value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value })}>
              <option value="">{c.all}</option>
              {['high', 'medium', 'low'].map((p) => <option key={p} value={p}>{t.priority[p]}</option>)}
            </IconSelect>
          </label>
          <label className={`flex-[1_1_170px] ${label}`}>{c.category}
            <IconSelect icon={Tags} value={draft.category_id} onChange={(e) => setDraft({ ...draft, category_id: e.target.value })}>
              <option value="">{c.all}</option>
              {categories.map((cat) => <option key={cat.id} value={cat.id}>{categoryName(cat)}</option>)}
            </IconSelect>
          </label>
          <label className={`flex-[1_1_170px] ${label}`}>{c.assignedTo}
            <IconSelect icon={UserRound} value={draft.assignee} onChange={(e) => setDraft({ ...draft, assignee: e.target.value })}>
              <option value="">{c.anyone}</option>
              <option value="unassigned">{c.unassigned}</option>
              {staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </IconSelect>
          </label>
          <div className="flex gap-2 w-full sm:w-auto">
            {filtered && (
              <button type="button" onClick={clearFilters}
                className="flex-1 sm:flex-none h-11 sm:h-10 inline-flex items-center justify-center gap-1.5 rounded-full border-[1.5px] border-line-strong bg-white text-ink-3 px-4 text-[13px] font-bold cursor-pointer hover:bg-[#F3F6FC]">
                <X size={15} aria-hidden="true" />{c.clear}
              </button>
            )}
            <button type="submit"
              className="flex-1 sm:flex-none h-11 sm:h-10 inline-flex items-center justify-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#0A3ECC,#3949C8)] text-white px-5 text-[13px] font-bold cursor-pointer shadow-[0_2px_6px_rgba(10,62,204,0.25)] hover:brightness-110">
              <Filter size={15} aria-hidden="true" />{c.filter}
            </button>
          </div>
        </form>

        <div role="tablist" aria-label={c.statusTabs} className="flex gap-2 px-4 sm:px-6 py-3 border-b border-line-soft overflow-x-auto">
          {TABS.map((name) => {
            const selected = name === tab;
            const count = data?.counts?.[name];
            const overdue = name === 'overdue';
            const look = selected
              ? (overdue ? 'bg-[#C5221F] text-white border-[#C5221F]' : 'bg-brand text-white border-brand')
              : (overdue ? 'bg-white text-[#C5221F] border-[#F6C6C2] hover:bg-[#FEF4F3]' : 'bg-white text-ink-3 border-line-strong hover:bg-[#F3F6FC]');
            return (
              <button key={name} type="button" role="tab" aria-selected={selected} onClick={() => update({ tab: name === 'open' ? '' : name, page: '' })}
                className={`shrink-0 inline-flex items-center gap-2 h-9 pl-3.5 pr-3 rounded-full border-[1.5px] text-[13px] font-bold whitespace-nowrap cursor-pointer ${look}`}>
                {c.tabs[name]}
                {count > 0 && name !== 'closed' && (
                  <span className={`rounded-full px-1.5 min-w-[20px] text-center text-[11.5px] leading-5 tabular-nums ${
                    selected ? 'bg-white/25 text-white' : overdue ? 'bg-[#FCE8E6]' : 'bg-[#F1F3F4] text-ink-2'}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative overflow-x-auto">
          <table className="crm-table w-full min-w-[960px] border-separate border-spacing-0 text-sm text-left">
            <thead>
              <tr className="text-xs">
                {[c.claimNo, c.customer, c.category, c.status, c.priority, c.assignedTo, c.submitted, c.due].map((h) => (
                  <th key={h} scope="col" className="font-bold px-4 py-2.5 border-b border-gray-200 whitespace-nowrap">{h}</th>
                ))}
                <th scope="col" className="px-2 py-2.5 border-b border-gray-200"><span className="sr-only">{c.openClaim}</span></th>
              </tr>
            </thead>
            <tbody>
              {data && !error && data.items.map((row) => (
                <tr key={row.id} onClick={(e) => { if (!e.target.closest('a')) navigate(`/claims/${row.id}`); }}
                  className={`cursor-pointer ${row.overdue ? 'bg-[#FFF7F7]' : ''}`}>
                  <th scope="row" className={`px-4 py-3 border-b border-gray-100 whitespace-nowrap ${row.overdue ? 'shadow-[inset_3px_0_0_#C5221F]' : ''}`}>
                    <Link to={`/claims/${row.id}`} className="text-brand hover:text-brand-dark font-bold no-underline">{row.claim_number}</Link>
                  </th>
                  <td className={td}><span className="inline-flex items-center gap-2"><Avatar name={row.customer_name} />{row.customer_name}</span></td>
                  <td className={td}>{categoryName(row)}</td>
                  <td className="px-4 py-3 border-b border-gray-100"><StatusBadge status={row.status} /></td>
                  <td className="px-4 py-3 border-b border-gray-100"><PriorityBadge priority={row.priority} /></td>
                  <td className={td}>
                    {row.assignee
                      ? <span className="inline-flex items-center gap-2"><Avatar name={row.assignee.name} />{row.assignee.name}</span>
                      : <span className="inline-flex items-center rounded-full border border-dashed border-line-strong px-2.5 py-0.5 text-xs text-ink-2">{c.unassigned}</span>}
                  </td>
                  <td className={td}>{shortDateTime(row.submitted_at)}</td>
                  <td className={td}><DueCell row={row} /></td>
                  <td className="px-2 py-3 border-b border-gray-100 text-right">
                    <ChevronRight size={18} aria-hidden="true" className="inline text-[#BDC1C6]" />
                  </td>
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
        {data && !error && data.items.length === 0 && (
          <div className="px-6 py-12 flex flex-col items-center text-center gap-2">
            <span className="w-12 h-12 rounded-2xl bg-[#F1F3F4] text-ink-2 flex items-center justify-center"><Search size={22} aria-hidden="true" /></span>
            <p className="m-0 text-[13px] text-ink-2">{c.empty}</p>
            {filtered && (
              <button type="button" onClick={clearFilters} className="mt-1 text-[13px] font-bold text-brand bg-transparent border-0 cursor-pointer hover:underline">{c.clear}</button>
            )}
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-t border-line-soft text-[13px] text-ink-2">
          <span>{data ? c.showing(first, last, data.total, c.tabs[tab]) : ''}</span>
          {pages > 1 && (
            <nav aria-label={c.pages} className="flex flex-wrap items-center gap-1">
              <button type="button" onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label={c.prevPage}
                className={`${pageButton} border-line-strong bg-white text-ink-3 cursor-pointer`}><ChevronLeft size={17} aria-hidden="true" /></button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" aria-current={n === page ? 'page' : undefined} onClick={() => goTo(n)}
                  className={`${pageButton} cursor-pointer ${n === page ? 'border-brand bg-brand text-white font-bold' : 'border-line-strong bg-white text-ink-3 hover:bg-[#F3F6FC]'}`}>
                  {n}
                </button>
              ))}
              <button type="button" onClick={() => goTo(page + 1)} disabled={page >= pages} aria-label={c.nextPage}
                className={`${pageButton} border-line-strong bg-white text-ink-3 cursor-pointer`}><ChevronRight size={17} aria-hidden="true" /></button>
            </nav>
          )}
        </footer>
      </section>
      <p className="m-0 flex items-start gap-2 text-xs text-ink-2"><Info size={15} aria-hidden="true" className="shrink-0 mt-px text-[#80868B]" />{c.overdueNote}</p>
    </>
  );
}
