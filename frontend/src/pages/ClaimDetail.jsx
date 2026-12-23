import { ArrowLeft, CalendarClock, Check, CheckCircle2, FileText, History, Lock, Send, SlidersHorizontal, StickyNote, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Avatar from '../components/Avatar.jsx';
import { PriorityBadge, StatusBadge } from '../components/Badges.jsx';
import CardHeader from '../components/CardHeader.jsx';
import { TimelineItem } from '../components/DashboardPanels.jsx';
import t, { categoryName } from '../i18n/index.js';
import { fullDateTime, shortDate, shortDateTime, spanText } from '../services/format.js';
import { useApi } from '../services/useApi.js';

const d = t.detail;
const card = 'bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0';
const selectClass = 'h-11 sm:h-10 border border-gray-300 rounded-lg px-2.5 font-normal bg-white text-gray-900 disabled:bg-gray-50 disabled:text-gray-600';
const STEPS = ['new', 'in_progress', 'resolved', 'closed'];

// New → In progress → Resolved → Closed, with the finished steps ticked.
function ProgressSteps({ status }) {
  const current = STEPS.indexOf(status);
  return (
    <ol aria-label={d.progress} className="list-none m-0 p-0 flex">
      {STEPS.map((step, i) => {
        const done = i < current || status === 'closed';
        const active = i === current && !done;
        return (
          <li key={step} aria-current={i === current ? 'step' : undefined} className="relative flex-1 min-w-0 flex flex-col items-center text-center gap-1.5">
            {i > 0 && <span aria-hidden="true" className={`absolute top-[13px] right-1/2 w-full h-0.5 ${i <= current ? 'bg-brand' : 'bg-line'}`} />}
            <span aria-hidden="true" className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 ${
              done ? 'bg-brand border-brand text-white' : active ? 'bg-white border-brand text-brand ring-4 ring-brand-soft' : 'bg-white border-line-strong text-ink-2'}`}>
              {done ? <Check size={15} /> : i + 1}
            </span>
            <span className={`text-xs sm:text-[13px] ${i === current ? 'font-bold text-ink' : 'text-ink-2'}`}>{t.status[step]}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Fact({ icon: Icon, tone, label, value, note, noteTone = 'text-ink-2' }) {
  return (
    <div className="min-w-0 px-4 py-4 sm:px-[22px] shadow-[inset_1px_0_0_#EEF2F7,inset_0_1px_0_#EEF2F7]">
      <p className="m-0 flex items-center gap-2 text-[12.5px] font-bold text-ink-2">
        <span className={`w-7 h-7 shrink-0 rounded-lg flex items-center justify-center ${tone}`}><Icon size={15} aria-hidden="true" /></span>{label}
      </p>
      <p className="m-0 mt-2 text-[15px] sm:text-[17px] font-bold break-words tabular-nums">{value}</p>
      {note && <p className={`m-0 mt-0.5 text-xs ${noteTone}`}>{note}</p>}
    </div>
  );
}

// What matters at a glance: deadline, person in charge, when it came in, notes.
function KeyFacts({ claim }) {
  const open = ['new', 'in_progress'].includes(claim.status);
  const left = new Date(claim.due_at).getTime() - Date.now();
  const limit = `${t.priority[claim.priority]}: ${d.limits[claim.priority]}`;
  const deadline = open
    ? { value: shortDateTime(claim.due_at), note: `${claim.overdue ? d.overdueBy(spanText(-left)) : d.timeLeft(spanText(left))} · ${limit}`,
      tone: claim.overdue ? 'bg-[#FCE8E6] text-[#C5221F]' : 'bg-[#FEF7E0] text-[#A35200]', noteTone: claim.overdue ? 'text-[#C5221F] font-bold' : undefined }
    : { value: t.status[claim.status], note: claim.status === 'resolved' ? d.autoCloseOn(shortDate(claim.auto_close_at)) : d.closedNote, tone: 'bg-[#E6F4EA] text-[#137333]' };
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-line rounded-[18px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_4px_14px_rgba(60,64,67,0.05)]">
      <Fact icon={CalendarClock} label={d.deadline} {...deadline} />
      <Fact icon={UserRound} tone="bg-[#EEF0FD] text-[#3949C8]" label={d.assignedTo} value={claim.assignee?.name ?? t.claims.unassigned} />
      <Fact icon={Send} tone="bg-brand-soft text-brand" label={d.submittedOn} value={shortDateTime(claim.submitted_at)} note={categoryName(claim)} />
      <Fact icon={StickyNote} tone="bg-[#F1F3F4] text-ink-3" label={d.notes} value={claim.notes.length} />
    </div>
  );
}

function Info({ label, children, wide }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <dt className="text-xs font-bold text-gray-500">{label}</dt>
      <dd className="mt-1 break-words">{children || <span className="text-gray-400">—</span>}</dd>
    </div>
  );
}

function HandlingForm({ claim, staff, manager, onSaved }) {
  const api = useApi();
  const assigneeId = claim.assignee ? String(claim.assignee.id) : '';
  const [status, setStatus] = useState(claim.status);
  const [priority, setPriority] = useState(claim.priority);
  const [assignee, setAssignee] = useState(assigneeId);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  // Take over the saved values when the claim changes. Done while rendering, not in an effect: an effect also runs
  // just after the form opens and could wipe a choice made in that moment.
  const [shown, setShown] = useState(claim);
  if (shown !== claim) {
    setShown(claim);
    setStatus(claim.status);
    setPriority(claim.priority);
    setAssignee(assigneeId);
  }

  const changed = status !== claim.status || priority !== claim.priority || assignee !== assigneeId;
  const statusOptions = [claim.status, ...claim.next_statuses];

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      let latest = claim;
      if (manager && assignee && assignee !== assigneeId) {
        latest = await api(`/claims/${claim.id}/assignee`, { method: 'PATCH', body: { assignee_id: Number(assignee) } });
      }
      if (manager && priority !== claim.priority) {
        latest = await api(`/claims/${claim.id}/priority`, { method: 'PATCH', body: { priority } });
      }
      if (status !== claim.status) {
        latest = await api(`/claims/${claim.id}/status`, { method: 'PATCH', body: { status } });
      }
      onSaved(latest, status !== claim.status ? status : null);
      setMessage({ ok: true, text: d.saved });
    } catch (error) {
      setMessage({ ok: false, text: error.code === 'INVALID_STATUS' ? d.statusNotAllowed : d.saveFailed });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="px-5 sm:px-6 py-5 flex flex-col gap-3.5 text-[13px]">
      <label className="flex flex-col gap-1 font-bold text-gray-700">{d.status}
        <select value={status} onChange={(e) => setStatus(e.target.value)} disabled={statusOptions.length === 1} className={selectClass}>
          {statusOptions.map((value) => <option key={value} value={value}>{t.status[value]}</option>)}
        </select>
        {claim.status === 'closed' && <span className="font-normal text-gray-500">{d.closedNote}</span>}
      </label>
      {manager ? (
        <>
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
        </>
      ) : (
        <dl className="flex flex-col gap-3.5 text-sm">
          <Info label={d.priority}><PriorityBadge priority={claim.priority} /></Info>
          <Info label={d.assignedTo}>{claim.assignee?.name}</Info>
        </dl>
      )}
      {message && <p role={message.ok ? 'status' : 'alert'} className={message.ok ? 'text-green-800' : 'text-red-700'}>{message.text}</p>}
      <button type="submit" disabled={busy || !changed}
        className="min-h-[44px] rounded-full bg-brand text-white text-sm font-bold hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed">
        {busy ? d.saving : d.save}
      </button>
    </form>
  );
}

function NoteForm({ claimId, onSaved }) {
  const api = useApi();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function add(event) {
    event.preventDefault();
    if (!body.trim()) { setError(d.noteEmpty); return; }
    setBusy(true);
    setError('');
    try {
      onSaved(await api(`/claims/${claimId}/notes`, { method: 'POST', body: { body } }));
      setBody('');
    } catch {
      setError(d.noteFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={add} className="flex flex-col gap-2 pt-4 border-t border-gray-100">
      <label htmlFor="note" className="text-[13px] font-bold text-gray-700">{d.addNote}</label>
      <textarea id="note" rows={3} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} placeholder={d.notePlaceholder}
        aria-invalid={error ? 'true' : undefined} aria-describedby={error ? 'note-error' : undefined}
        className={`w-full box-border border rounded-lg px-3 py-2.5 text-base sm:text-sm resize-y ${error ? 'border-red-600' : 'border-gray-300'}`} />
      {error && <p id="note-error" role="alert" className="text-[13px] text-red-700">{error}</p>}
      <button type="submit" disabled={busy}
        className="self-stretch sm:self-end min-h-[44px] sm:min-h-[40px] rounded-full bg-brand text-white px-[18px] text-sm font-bold hover:bg-brand-dark disabled:opacity-50">
        {busy ? d.saving : d.addNoteButton}
      </button>
    </form>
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
  const [resolvedBanner, setResolvedBanner] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState('');

  function saved(latest, newStatus) {
    setClaim(latest);
    setResolvedBanner(newStatus === 'resolved');
  }

  async function markResolved() {
    setResolving(true);
    setResolveError('');
    try {
      saved(await api(`/claims/${claim.id}/status`, { method: 'PATCH', body: { status: 'resolved' } }), 'resolved');
    } catch {
      setResolveError(d.saveFailed);
    } finally {
      setResolving(false);
    }
  }

  useEffect(() => {
    setResolvedBanner(false);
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

  return (
    <>
      {back}
      <section className={`${card} px-4 sm:px-6 py-5 flex flex-col gap-6`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <span aria-hidden="true" className="hidden sm:flex w-14 h-14 shrink-0 rounded-2xl bg-brand-soft text-brand text-2xl font-bold items-center justify-center">{[...claim.customer_name.trim()][0]?.toUpperCase()}</span>
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl leading-[1.4] font-bold">{claim.claim_number}</h1>
              <StatusBadge status={claim.status} large />
              <PriorityBadge priority={claim.priority} large />
            </div>
            <p className="text-sm text-ink-2 break-words">{claim.customer_name} · {categoryName(claim)} · {d.submittedOn} {fullDateTime(claim.submitted_at)}</p>
          </div>
        </div>
        {claim.next_statuses.includes('resolved') && (
          <div className="flex flex-col items-stretch sm:items-end gap-1 w-full sm:w-auto">
            <button type="button" onClick={markResolved} disabled={resolving}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] rounded-full bg-green-800 text-white px-[18px] text-sm font-bold hover:bg-green-900 disabled:opacity-50">
              <CheckCircle2 size={17} aria-hidden="true" />{resolving ? d.saving : d.markResolved}
            </button>
            {resolveError && <p role="alert" className="text-[13px] text-red-700">{resolveError}</p>}
          </div>
        )}
      </div>
      <ProgressSteps status={claim.status} />
      </section>
      {resolvedBanner && claim.status === 'resolved' && (
        <div role="status" className="flex items-center gap-2.5 px-4 py-3 rounded-[10px] bg-green-50 border border-green-200 text-green-800 text-sm">
          <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
          {d.resolvedBanner(fullDateTime(claim.auto_close_at).slice(0, 10))}
        </div>
      )}

      <KeyFacts claim={claim} />

      <div className="flex flex-wrap gap-5 items-start">
        <div className="flex-[999_1_520px] min-w-0 flex flex-col gap-5">
          <section className={card}>
            <CardHeader icon={FileText} title={d.fromForm} />
            <dl className="px-5 sm:px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <Info label={d.customerName}>{claim.customer_name}</Info>
              <Info label={d.email}><a href={`mailto:${claim.customer_email}`} className="text-brand">{claim.customer_email}</a></Info>
              <Info label={d.phone}>{claim.customer_phone}</Info>
              <Info label={d.orderNo}>{claim.order_number}</Info>
              <Info label={d.category}>{categoryName(claim)}</Info>
              <Info label={d.numberSent}>{d.confirmationAt(shortDateTime(claim.submitted_at))}</Info>
              <Info label={d.description} wide><span className="block whitespace-pre-wrap leading-7 text-ink-3 bg-[#F8FAFD] border border-line-soft rounded-2xl px-4 py-3">{claim.description}</span></Info>
            </dl>
          </section>

          <section className={card}>
            <CardHeader icon={StickyNote} tone="bg-[#EEF0FD] text-[#3949C8]" title={d.notes}
              help={<span className="inline-flex items-center gap-1.5"><Lock size={13} aria-hidden="true" />{d.notesPrivate}</span>} />
            <div className="px-5 sm:px-6 py-5 flex flex-col gap-4">
              {claim.notes.length === 0 && <p className="text-sm text-gray-500">{d.noNotes}</p>}
              {claim.notes.map((note) => (
                <article key={note.id} className="flex gap-3">
                  <Avatar name={note.author.name} />
                  <div className="flex-1 min-w-0 text-sm bg-[#F8FAFD] border border-line-soft rounded-2xl px-4 py-3">
                    <p><strong>{note.author.name}</strong> <span className="text-gray-500 text-xs">{shortDateTime(note.created_at)}</span></p>
                    <p className="mt-1 leading-7 text-gray-700 whitespace-pre-wrap break-words">{note.body}</p>
                  </div>
                </article>
              ))}
              {claim.status !== 'closed' && <NoteForm claimId={claim.id} onSaved={setClaim} />}
            </div>
          </section>
        </div>

        <aside className="flex-[1_1_300px] min-w-0 flex flex-col gap-5">
          <section className={card}>
            <CardHeader icon={SlidersHorizontal} tone="bg-[#FEF7E0] text-[#A35200]" title={d.handling} />
            <HandlingForm claim={claim} staff={staff} manager={manager} onSaved={saved} />
          </section>

          <section className={card}>
            <CardHeader icon={History} tone="bg-[#E4F7FB] text-[#00838F]" title={d.history} />
            <ol className="px-4 sm:px-6 py-5 m-0 list-none">
              {claim.history.map((h, i) => (
                <TimelineItem key={h.id} type={h.change_type} title={d.historyLabel[h.change_type]} last={i === claim.history.length - 1}
                  meta={`${shortDateTime(h.created_at)}${h.actor ? ` · ${h.actor.name}` : ''}`}>{d.historyText(h)}</TimelineItem>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}
