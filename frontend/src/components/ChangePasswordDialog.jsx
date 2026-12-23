import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import t from '../i18n/index.js';
import { useApi } from '../services/useApi.js';
import Dialog from './Dialog.jsx';

const p = t.password;
const MIN = { manager: 12, staff: 8 }; // same as MIN_PASSWORD in backend/app/api/auth.py
const button = 'min-h-[44px] sm:min-h-[40px] rounded-full px-[18px] text-sm font-bold disabled:opacity-50';

function PasswordField({ id, label, hint, error, value, onChange, show, autoComplete }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1 text-[13px]">
      <label htmlFor={id} className="font-bold text-ink-3">{label}</label>
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
        maxLength={200} autoComplete={autoComplete} aria-invalid={Boolean(error)} aria-describedby={describedBy}
        className={`w-full h-11 box-border rounded-xl border-[1.5px] px-3 text-base sm:text-sm text-ink focus:outline-none focus:border-brand focus:ring-4 focus:ring-brand-soft ${error ? 'border-red-600' : 'border-line-strong'}`} />
      {hint && <p id={`${id}-hint`} className="m-0 text-xs text-ink-2">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="m-0 text-red-700">{error}</p>}
    </div>
  );
}

// Change one's own password (FR-22), opened from the account menu by managers and staff.
export default function ChangePasswordDialog({ user, onClose }) {
  const api = useApi();
  const [values, setValues] = useState({ current: '', next: '', repeat: '' });
  const [errors, setErrors] = useState({});
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const min = MIN[user.role];
  const set = (key) => (value) => { setValues((v) => ({ ...v, [key]: value })); setErrors((e) => ({ ...e, [key]: undefined })); };

  async function submit(event) {
    event.preventDefault();
    const found = {};
    if (!values.current) found.current = p.currentRequired;
    if (values.next.trim().length < min) found.next = p.tooShort(min);
    else if (values.next === values.current) found.next = p.same;
    if (values.repeat !== values.next) found.repeat = p.mismatch;
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api('/auth/password', { method: 'POST', body: { current_password: values.current, new_password: values.next } });
      setDone(true);
    } catch (error) {
      const byCode = {
        WRONG_PASSWORD: { current: p.wrong }, LOGIN_LOCKED: { current: p.locked },
        PASSWORD_TOO_SHORT: { next: p.tooShort(min) }, SAME_PASSWORD: { next: p.same },
      };
      setErrors(byCode[error.code] ?? { form: p.failed });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Dialog title={p.title} onClose={onClose}
        footer={<button type="button" onClick={onClose} className={`${button} bg-brand text-white hover:bg-brand-dark`}>{t.close}</button>}>
        <div role="status" className="flex items-start gap-3">
          <CheckCircle2 size={22} aria-hidden="true" className="shrink-0 text-[#137333]" />
          <div>
            <p className="m-0 text-sm font-bold">{p.done}</p>
            <p className="mt-1 mb-0 text-[13px] text-ink-2">{p.doneHelp}</p>
          </div>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title={p.title} onClose={onClose} footer={(
      <>
        <button type="button" onClick={onClose} className={`${button} border-[1.5px] border-line-strong bg-white text-ink-3 hover:bg-gray-50`}>{p.cancel}</button>
        <button type="submit" form="password-form" disabled={busy} className={`${button} bg-brand text-white hover:bg-brand-dark`}>{busy ? p.saving : p.save}</button>
      </>
    )}>
      <form id="password-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
        {errors.form && <p role="alert" className="m-0 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{errors.form}</p>}
        <PasswordField id="pw-current" label={p.current} error={errors.current} value={values.current} onChange={set('current')} show={show} autoComplete="current-password" />
        <PasswordField id="pw-next" label={p.next} hint={p.hint(min)} error={errors.next} value={values.next} onChange={set('next')} show={show} autoComplete="new-password" />
        <PasswordField id="pw-repeat" label={p.repeat} error={errors.repeat} value={values.repeat} onChange={set('repeat')} show={show} autoComplete="new-password" />
        <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show}
          className="self-start inline-flex items-center gap-1.5 min-h-[40px] text-[13px] font-bold text-brand hover:underline">
          {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}{show ? p.hideAll : p.showAll}
        </button>
        {/* For password managers; last, so the dialog focuses the first visible box. */}
        <input type="text" name="username" value={user.login_id} readOnly autoComplete="username" className="hidden" />
      </form>
    </Dialog>
  );
}
