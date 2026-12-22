import { ArrowLeft, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { OverdueBadge, PriorityBadge, StatusBadge } from '../components/Badges.jsx';
import t from '../i18n/en.js';
import { durationSince, fullDateTime, shortDateTime } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const d = t.detail;
const card = 'bg-white border border-gray-200 rounded-xl shadow-[0_1px_2px_rgba(16,24,40,0.04)] min-w-0';
const selectClass = 'h-11 sm:h-10 border border-gray-300 rounded-lg px-2.5 font-normal bg-white text-gray-900 disabled:bg-gray-50 disabled:text-gray-600';
const HISTORY_DOT = { new_claim: 'bg-gray-500', assignment: 'bg-brand', priority: 'bg-brand', status: 'bg-amber-600', note: 'bg-gray-400' };

function initials(name) {
  return name.trim().split(/\s+/).map((p) => p.charAt(0)).join('').slice(0, 2).toUpperCase();
}

function Info({ label, children, wide }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <dt className="text-xs font-bold text-gray-500">{label}</dt>
      <dd className="mt-1 break-words">{children || <span className="text-gray-400">—</span>}</dd>
    </div>
  );
}

function HandlingForm({ claim, staff, onSaved }) {
  const api = useApi();
  const [priority, setPriority] = useState(claim.priority);
  const [assignee, setAssignee] = useState(claim.assignee ? String(claim.assignee.id) : '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setPriority(claim.priority);
    setAssignee(claim.assignee ? String(claim.assignee.id) : '');
  }, [claim]);

  const changed = priority !== claim.priority || assignee !== (claim.assignee ? String(claim.assignee.id) : '');

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      let latest = claim;
      if (assignee && assignee !== (claim.assignee ? String(claim.assignee.id) : '')) {
        latest = await api(`/claims/${claim.id}/assignee`, { method: 'PATCH', body: { assignee_id: Number(assignee) } });
      }
      if (priority !== claim.priority) {
        latest = await api(`/claims/${claim.id}/priority`, { method: 'PATCH', body: { priority } });
      }
      onSaved(latest);
      setMessage({ ok: true, text: d.saved });
    } catch {
      setMessage({ ok: false, text: d.saveFailed });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="px-5 sm:px-6 py-5 flex flex-col gap-3.5 text-[13px]">
      <label className="flex flex-col gap-1 font-bold text-gray-700">{d.status}
        {/* Status changes arrive with the staff workflow (Phase 4). */}
        <select value={claim.status} disabled className={selectClass}><option value={claim.status}>{t.status[claim.status]}</option></select>
      </label>
      <label className="flex flex-col gap-1 font-bold text-gray-700">
        <span>{d.priority} <span className="font-normal text-gray-500">{d.managerOnly}</span></span>
        <select value={priority} onChange={(e) => setPriority(e.target.value)} className={selectClass}>
          {['high', 'medium', 'low'].map((p) => <option key={p} value={p}>{d.priorityOption[p]}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1 font-bold text-gray-700">
        <span>{d.assignedTo} <span className="font-normal text-gray-500">{d.managerOnly}</span></span>
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)} className={selectClass}>
          {!claim.assignee && <option value="">{t.claims.unassigned}</option>}
          {staff.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          {claim.assignee && !staff.some((p) => p.id === claim.assignee.id) && <option value={claim.assignee.id}>{claim.assignee.name}</option>}
        </select>
      </label>
      {message && <p role={message.ok ? 'status' : 'alert'} className={message.ok ? 'text-green-800' : 'text-red-700'}>{message.text}</p>}
      <button type="submit" disabled={busy || !changed}
        className="min-h-[44px] rounded-lg bg-brand text-white text-sm font-bold hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed">
        {busy ? d.saving : d.save}
      </button>
    </form>
  );
}

function StaffHandling({ claim }) {
  return (
    <dl className="px-5 sm:px-6 py-5 flex flex-col gap-3.5 text-sm">
      <Info label={d.status}><StatusBadge status={claim.status} /></Info>
      <Info label={d.priority}><PriorityBadge priority={claim.priority} /></Info>
      <Info label={d.assignedTo}>{claim.assignee?.name}</Info>
    </dl>
  );
}

export default function ClaimDetail() {
  const { id } = useParams();
  const api = useApi();
  const { user } = useAuth();
  const manager = user.role === 'manager';
  const [claim, setClaim] = useState(null);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    setClaim(null);
    setError('');
    api(`/claims/${id}`).then(setClaim).catch((err) => setError(err.status === 404 ? d.notFound : d.loadFailed));
  }, [api, id]);

  useEffect(() => {
    if (manager) api('/assignees').then(setStaff).catch(() => {});
  }, [api, manager]);

  const backTo = manager ? '/claims' : '/my-claims';
  const back = (
    <Link to={backTo} className="self-start inline-flex items-center gap-1.5 min-h-[32px] text-sm text-brand hover:text-brand-dark no-underline">
      <ArrowLeft size={16} aria-hidden="true" />{manager ? d.back : d.backMine}
    </Link>
  );

  if (error) return <>{back}<p role="alert" className="text-red-700">{error}</p></>;
  if (!claim) return <>{back}<p className="text-gray-600 text-sm">{t.loading}</p></>;

  const overdueFor = claim.overdue ? durationSince(claim.due_at) : '';

  return (
    <>
      {back}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold">{claim.claim_number}</h1>
            <StatusBadge status={claim.status} large />
            <PriorityBadge priority={claim.priority} large />
            {claim.overdue && <OverdueBadge>{d.overdueBy(overdueFor)}</OverdueBadge>}
          </div>
          <p className="text-sm text-gray-600">{claim.customer_name} · {claim.category} · {d.submittedOn} {fullDateTime(claim.submitted_at)}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-5 items-start">
        <div className="flex-[999_1_520px] min-w-0 flex flex-col gap-5">
          <section className={card}>
            <header className="px-5 sm:px-6 py-4 border-b border-gray-200"><h2 className="text-base font-bold">{d.fromForm}</h2></header>
            <dl className="px-5 sm:px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <Info label={d.customerName}>{claim.customer_name}</Info>
              <Info label={d.email}><a href={`mailto:${claim.customer_email}`} className="text-brand">{claim.customer_email}</a></Info>
              <Info label={d.phone}>{claim.customer_phone}</Info>
              <Info label={d.orderNo}>{claim.order_number}</Info>
              <Info label={d.category}>{claim.category}</Info>
              <Info label={d.numberSent}>{d.confirmationAt(shortDateTime(claim.submitted_at))}</Info>
              <Info label={d.description} wide><span className="whitespace-pre-wrap leading-7 text-gray-700">{claim.description}</span></Info>
            </dl>
          </section>

          <section className={card}>
            <header className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-gray-200">
              <h2 className="text-base font-bold">{d.notes}</h2>
              <span className="inline-flex items-center gap-1.5 text-xs text-gray-500"><Lock size={14} aria-hidden="true" />{d.notesPrivate}</span>
            </header>
            <div className="px-5 sm:px-6 py-5 flex flex-col gap-4">
              {claim.notes.length === 0 && <p className="text-sm text-gray-500">{d.noNotes}</p>}
              {claim.notes.map((note) => (
                <article key={note.id} className="flex gap-3">
                  <span className="w-8 h-8 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center shrink-0">{initials(note.author.name)}</span>
                  <div className="flex-1 min-w-0 text-sm">
                    <p><strong>{note.author.name}</strong> <span className="text-gray-500 text-xs">{shortDateTime(note.created_at)}</span></p>
                    <p className="mt-1 leading-7 text-gray-700 whitespace-pre-wrap break-words">{note.body}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex-[1_1_300px] min-w-0 flex flex-col gap-5">
          <section className={card}>
            <header className="px-5 sm:px-6 py-4 border-b border-gray-200"><h2 className="text-base font-bold">{d.handling}</h2></header>
            {manager ? <HandlingForm claim={claim} staff={staff} onSaved={setClaim} /> : <StaffHandling claim={claim} />}
          </section>

          {['new', 'in_progress'].includes(claim.status) && (
            <section className={`rounded-xl border px-5 py-4 text-sm ${claim.overdue ? 'bg-red-50 border-red-200 text-red-900' : 'bg-white border-gray-200 text-gray-700'}`}>
              <h2 className={`text-sm font-bold ${claim.overdue ? 'text-red-700' : 'text-gray-900'}`}>{d.deadline}</h2>
              <p className="mt-1.5">{d.dueText(fullDateTime(claim.due_at), t.priority[claim.priority], d.limits[claim.priority])}</p>
              {claim.overdue && <p className="mt-1 font-bold">{d.overdueBy(overdueFor)}</p>}
            </section>
          )}

          <section className={card}>
            <header className="px-5 sm:px-6 py-4 border-b border-gray-200"><h2 className="text-base font-bold">{d.history}</h2></header>
            <ol className="px-5 sm:px-6 py-5 list-none flex flex-col gap-3.5 text-[13px]">
              {claim.history.map((h) => (
                <li key={h.id} className="flex gap-2.5">
                  <span className={`w-2.5 h-2.5 mt-1 rounded-full shrink-0 ${HISTORY_DOT[h.change_type] ?? 'bg-gray-400'}`} />
                  <span className="min-w-0 break-words">
                    <strong>{d.historyLabel[h.change_type]}</strong> {d.historyText(h)}
                    <br /><span className="text-gray-500">{shortDateTime(h.created_at)}{h.actor ? ` · ${h.actor.name}` : ''}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}
