import { AlertTriangle, ArrowDown, ArrowUp, Check, CheckCircle2, ChevronsUpDown, Timer, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import t, { categoryName } from '../i18n/index.js';
import { shortDateTime, spanText } from '../services/format.js';
import { nextSort, sortRows } from '../services/sortRows.js';
import { useApi } from '../services/useApi.js';
import Avatar from './Avatar.jsx';
import { PriorityBadge } from './Badges.jsx';
import CardHeader from './CardHeader.jsx';
import { CountChip, Empty, card } from './DashboardParts.jsx';

const d = t.dashboard;
const td = 'px-4 py-3 border-b border-gray-100 whitespace-nowrap text-gray-700';
const HOUR = 3600000;

// Table whose column headers sort the rows. `columns`: [{ key, label }]; without a key the column is not sortable.
function SortTable({ columns, sort, onSort, children }) {
  return (
    <div className="relative overflow-x-auto">
      <table className="crm-table w-full min-w-[640px] border-separate border-spacing-0 text-sm text-left">
        <thead>
          <tr className="text-xs">
            {columns.map(({ key, label }) => {
              const active = key && sort.key === key;
              const Icon = !active ? ChevronsUpDown : sort.down ? ArrowDown : ArrowUp;
              return (
                <th key={key ?? 'action'} scope="col" aria-sort={active ? (sort.down ? 'descending' : 'ascending') : undefined}
                  className="font-bold px-4 py-1 border-b border-gray-200 whitespace-nowrap">
                  {key ? (
                    <button type="button" onClick={() => onSort(nextSort(sort, key))} title={d.sortBy(label)}
                      className="inline-flex items-center gap-1 min-h-[30px] p-0 bg-transparent border-0 text-inherit font-bold cursor-pointer hover:underline focus-visible:outline-white">
                      {label}<Icon size={13} aria-hidden="true" className={active ? '' : 'opacity-50'} />
                    </button>
                  ) : <span className="sr-only">{label}</span>}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

// A row that opens its claim when clicked, except on its own links and controls.
function ClaimRow({ row, children }) {
  const navigate = useNavigate();
  return (
    <tr className="cursor-pointer" onClick={(e) => { if (!e.target.closest('a, button, select, form')) navigate(`/claims/${row.id}`); }}>
      <th scope="row" className="px-4 py-3 border-b border-gray-100 font-medium whitespace-nowrap">
        <Link to={`/claims/${row.id}`} className="text-brand hover:text-brand-dark font-bold no-underline">{row.claim_number}</Link>
      </th>
      <td className={td}>{row.customer_name}</td>
      <td className={td}>{categoryName(row)}</td>
      {children}
    </tr>
  );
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

// Overdue claims: filter by priority, sort by any column, click a row to open the claim.
export function OverdueClaims({ rows, now }) {
  const [sort, setSort] = useState({ key: 'overdue', down: true });
  const [chosen, setChosen] = useState('');
  const count = (p) => rows.filter((row) => row.priority === p).length;
  const priorities = ['high', 'medium', 'low'].filter(count);
  const priority = priorities.includes(chosen) ? chosen : '';
  const shown = sortRows(priority ? rows.filter((row) => row.priority === priority) : rows, sort);
  return (
    <section className={`flex flex-col ${card}`}>
      <CardHeader icon={AlertTriangle} tone="bg-[#FCE8E6] text-[#C5221F]" title={d.overdueTitle} help={d.overdueHelp}
        right={rows.length > 0
          ? <CountChip tone="bg-[#FCE8E6] text-[#C5221F]">{d.count(rows.length)}</CountChip>
          : <CountChip tone="bg-[#E6F4EA] text-[#137333]">{d.allClear}</CountChip>} />
      {rows.length === 0
        ? <div className="flex-1 flex items-center justify-center"><Empty icon={CheckCircle2} tone="bg-[#E6F4EA] text-[#137333]" title={d.allClear} text={d.noOverdue} /></div>
        : (
          <>
            <div role="group" aria-label={d.filterPriority} className="flex flex-wrap gap-2 px-4 sm:px-6 py-3">
              {['', ...priorities].map((p) => (
                <button key={p || 'all'} type="button" aria-pressed={priority === p} onClick={() => setChosen(p)}
                  className={`min-h-[34px] px-3.5 rounded-full border text-[13px] font-bold cursor-pointer ${priority === p ? 'bg-brand border-brand text-white' : 'bg-white border-line-strong text-ink-3 hover:bg-[#F3F6FC] hover:text-brand'}`}>
                  {p ? t.priority[p] : d.filterAll} <span className="tabular-nums">{p ? count(p) : rows.length}</span>
                </button>
              ))}
            </div>
            <SortTable sort={sort} onSort={setSort} columns={[
              { key: 'number', label: t.claims.claimNo }, { key: 'customer', label: t.claims.customer }, { key: 'category', label: t.claims.category },
              { key: 'priority', label: t.claims.priority }, { key: 'assignee', label: t.claims.assignedTo }, { key: 'overdue', label: d.overdueBy }]}>
              {shown.map((row) => (
                <ClaimRow key={row.id} row={row}>
                  <td className={td}><PriorityBadge priority={row.priority} /></td>
                  <td className={td}>
                    {row.assignee
                      ? <span className="inline-flex items-center gap-2"><Avatar name={row.assignee.name} />{row.assignee.name}</span>
                      : <span className="text-gray-500">{t.claims.unassigned}</span>}
                  </td>
                  <td className={td}>
                    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold bg-[#FCE8E6] text-[#C5221F]">
                      <Timer size={13} aria-hidden="true" />{spanText(now - new Date(row.due_at).getTime())}
                    </span>
                  </td>
                </ClaimRow>
              ))}
            </SortTable>
          </>
        )}
    </section>
  );
}

// Staff picker shown in place of the Assign button. Each name shows how many open claims the person already has.
function AssignForm({ row, staff, onSaved, onCancel }) {
  const api = useApi();
  const [person, setPerson] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setFailed(false);
    try {
      const claim = await api(`/claims/${row.id}/assignee`, { method: 'PATCH', body: { assignee_id: Number(person) } });
      onSaved({ id: row.id, number: row.claim_number, name: claim.assignee.name });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} onKeyDown={(e) => { if (e.key === 'Escape' && !busy) onCancel(); }} className="inline-flex flex-col items-end gap-1">
      <span className="inline-flex items-center gap-1.5">
        <select autoFocus required value={person} disabled={busy} onChange={(e) => setPerson(e.target.value)} aria-label={d.assignTo(row.claim_number)}
          className="min-h-[36px] max-w-[190px] rounded-full border border-line-strong bg-white pl-3 pr-2 text-[13px]">
          <option value="">{d.chooseStaff}</option>
          {staff.map((p) => <option key={p.id} value={p.id}>{p.name} ({d.teamOpen(p.open_claims)})</option>)}
        </select>
        <button type="submit" disabled={!person || busy} aria-label={d.saveAssign} title={d.saveAssign}
          className="w-9 h-9 shrink-0 rounded-full border-0 bg-brand text-white inline-flex items-center justify-center cursor-pointer hover:bg-brand-dark disabled:opacity-40 disabled:cursor-default">
          <Check size={17} aria-hidden="true" />
        </button>
        <button type="button" disabled={busy} onClick={onCancel} aria-label={d.cancelAssign} title={d.cancelAssign}
          className="w-9 h-9 shrink-0 rounded-full border border-line-strong bg-white text-ink-3 inline-flex items-center justify-center cursor-pointer hover:bg-[#F3F6FC]">
          <X size={17} aria-hidden="true" />
        </button>
      </span>
      {failed && <span role="alert" className="text-xs text-red-700">{d.assignFailed}</span>}
    </form>
  );
}

// New claims without a staff member: assign one here, sort by any column, click a row to open the claim.
export function WaitingClaims({ rows, now, onAssigned }) {
  const api = useApi();
  const [sort, setSort] = useState({ key: 'submitted', down: false });
  const [editing, setEditing] = useState(null);
  const [staff, setStaff] = useState(null);
  const [message, setMessage] = useState(null);

  async function open(row) {
    setMessage(null);
    try {
      const people = await api('/staff'); // fresh each time, so the open-claim numbers are right
      setStaff(people.filter((p) => p.role === 'staff' && p.is_active));
      setEditing(row.id);
    } catch {
      setMessage({ failed: true });
    }
  }

  return (
    <section className={`flex-1 ${card}`}>
      <CardHeader icon={UserPlus} tone="bg-brand-soft text-brand" title={d.waitingTitle} help={d.waitingHelp}
        right={rows.length > 0 ? <CountChip>{d.count(rows.length)}</CountChip> : null} />
      <div role="status">
        {message && (
          <p className={`m-0 px-4 sm:px-6 py-2.5 text-[13px] font-bold ${message.failed ? 'bg-[#FCE8E6] text-[#C5221F]' : 'bg-[#E6F4EA] text-[#137333]'}`}>
            {message.failed ? d.staffFailed : <><Link to={`/claims/${message.id}`} className="text-inherit underline">{message.number}</Link> {d.assignedTo(message.name)}</>}
          </p>
        )}
      </div>
      {rows.length === 0 ? <Empty icon={CheckCircle2} tone="bg-[#E6F4EA] text-[#137333]" title={d.allClear} text={d.noWaiting} /> : (
        <SortTable sort={sort} onSort={setSort} columns={[
          { key: 'number', label: t.claims.claimNo }, { key: 'customer', label: t.claims.customer }, { key: 'category', label: t.claims.category },
          { key: 'submitted', label: t.claims.submitted }, { key: 'due', label: d.timeLeft }, { label: d.assign }]}>
          {sortRows(rows, sort).map((row) => (
            <ClaimRow key={row.id} row={row}>
              <td className={td}>{shortDateTime(row.submitted_at)}</td>
              <td className={td}><TimeLeft ms={new Date(row.due_at).getTime() - now} /></td>
              <td className={`${td} text-right`}>
                {editing === row.id
                  ? <AssignForm row={row} staff={staff} onCancel={() => setEditing(null)}
                      onSaved={(result) => { setEditing(null); setMessage(result); onAssigned(); }} />
                  : (
                    <button type="button" onClick={() => open(row)} aria-label={d.assignTo(row.claim_number)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full border-0 bg-brand text-white text-[13px] font-bold cursor-pointer hover:bg-brand-dark">
                      <UserPlus size={15} aria-hidden="true" />{d.assign}
                    </button>
                  )}
              </td>
            </ClaimRow>
          ))}
        </SortTable>
      )}
    </section>
  );
}
