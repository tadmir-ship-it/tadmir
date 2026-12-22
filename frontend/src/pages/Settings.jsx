import { useEffect, useState } from 'react';
import Dialog from '../components/Dialog.jsx';
import t from '../i18n/index.js';
import { useApi } from '../services/useApi.js';

const s = t.settings;
const card = 'bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0';
const inputClass = (bad) => `w-full h-11 sm:h-10 box-border border rounded-lg px-3 text-base sm:text-sm font-normal text-gray-900 ${bad ? 'border-red-600' : 'border-gray-300'}`;
const primary = 'min-h-[44px] sm:min-h-[40px] rounded-full bg-brand text-white px-[18px] text-sm font-bold hover:bg-brand-dark disabled:opacity-50';
const secondary = 'min-h-[44px] sm:min-h-[40px] rounded-full border-[1.5px] border-line-strong bg-white text-gray-700 px-[18px] text-sm font-bold hover:bg-gray-50';

function fieldErrors(error) {
  const taken = { login_id: s.errors.loginIdTaken, name_en: s.errors.nameEnTaken };
  return Object.fromEntries((error.fields || []).map((f) => [f.field, (f.type === 'taken' && taken[f.field]) || f.message]));
}

function Field({ id, label, hint, error, children }) {
  return (
    <div className="flex flex-col gap-1 text-[13px]">
      <label htmlFor={id} className="font-bold text-gray-700">{label}{hint && <span className="font-normal text-gray-500"> {hint}</span>}</label>
      {children}
      {error && <p id={`${id}-error`} className="text-red-700">{error}</p>}
    </div>
  );
}

function StaffDialog({ staff, onClose, onSaved }) {
  const api = useApi();
  const editing = Boolean(staff);
  const [values, setValues] = useState({
    name: staff?.name ?? '', email: staff?.email ?? '', login_id: staff?.login_id ?? '', password: '', is_active: staff?.is_active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setValues({ ...values, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function save(event) {
    event.preventDefault();
    const local = {};
    if (!values.name.trim()) local.name = s.errors.name;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim())) local.email = s.errors.email;
    if (!/^[A-Za-z0-9._-]{3,50}$/.test(values.login_id.trim())) local.login_id = s.errors.loginId;
    if ((!editing || values.password) && values.password.length < 8) local.password = s.errors.password;
    setErrors(local);
    setMessage('');
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      const body = { name: values.name, email: values.email, login_id: values.login_id };
      const rows = editing
        ? await api(`/staff/${staff.id}`, { method: 'PUT', body: { ...body, is_active: values.is_active, password: values.password || null } })
        : await api('/staff', { method: 'POST', body: { ...body, password: values.password } });
      onSaved(rows, editing ? s.staffSaved(values.name) : s.staffAdded(values.name));
    } catch (error) {
      setErrors(fieldErrors(error));
      setMessage(error.fields?.length ? '' : s.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  const describe = (key) => (errors[key] ? { 'aria-invalid': 'true', 'aria-describedby': `staff-${key}-error` } : {});
  return (
    <Dialog title={editing ? s.editStaff(staff.name) : s.addStaffTitle} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className={secondary}>{s.cancel}</button>
        <button type="submit" form="staff-form" disabled={busy} className={primary}>{busy ? s.saving : editing ? s.save : s.addStaffButton}</button>
      </>}>
      <form id="staff-form" onSubmit={save} noValidate className="flex flex-col gap-4">
        {message && <p role="alert" className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{message}</p>}
        <Field id="staff-name" label={s.name} error={errors.name}>
          <input id="staff-name" value={values.name} onChange={set('name')} maxLength={100} autoComplete="off" className={inputClass(errors.name)} {...describe('name')} />
        </Field>
        <Field id="staff-email" label={s.email} error={errors.email}>
          <input id="staff-email" type="email" value={values.email} onChange={set('email')} maxLength={254} autoComplete="off" className={inputClass(errors.email)} {...describe('email')} />
        </Field>
        <Field id="staff-login_id" label={s.loginId} hint={s.loginIdHint} error={errors.login_id}>
          <input id="staff-login_id" value={values.login_id} onChange={set('login_id')} maxLength={50} autoComplete="off" autoCapitalize="none" className={inputClass(errors.login_id)} {...describe('login_id')} />
        </Field>
        <Field id="staff-password" label={editing ? s.newPassword : s.password} hint={editing ? s.newPasswordHint : s.passwordHint} error={errors.password}>
          <input id="staff-password" type="password" value={values.password} onChange={set('password')} maxLength={200} autoComplete="new-password" className={inputClass(errors.password)} {...describe('password')} />
        </Field>
        {editing && (
          <label className="flex items-start gap-3 min-h-[44px] text-sm">
            <input type="checkbox" checked={values.is_active} onChange={set('is_active')} className="mt-0.5 w-5 h-5 accent-brand" />
            <span><strong>{s.active}</strong><br /><span className="text-gray-500 text-[13px]">{s.activeHint}</span></span>
          </label>
        )}
      </form>
    </Dialog>
  );
}

function CategoryDialog({ category, onClose, onSaved }) {
  const api = useApi();
  const [values, setValues] = useState({ name_en: category.name_en, name_ja: category.name_ja, is_active: category.is_active });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setValues({ ...values, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function save(event) {
    event.preventDefault();
    const local = {};
    if (!values.name_en.trim()) local.name_en = s.errors.nameEn;
    if (!values.name_ja.trim()) local.name_ja = s.errors.nameJa;
    setErrors(local);
    setMessage('');
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      onSaved(await api(`/categories/${category.id}`, { method: 'PUT', body: values }), s.categorySaved(values.name_en));
    } catch (error) {
      setErrors(fieldErrors(error));
      setMessage(error.fields?.length ? '' : s.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={s.editCategory(category.name_en)} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className={secondary}>{s.cancel}</button>
        <button type="submit" form="category-form" disabled={busy} className={primary}>{busy ? s.saving : s.save}</button>
      </>}>
      <form id="category-form" onSubmit={save} noValidate className="flex flex-col gap-4">
        {message && <p role="alert" className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{message}</p>}
        <Field id="cat-name_en" label={s.nameEn} error={errors.name_en}>
          <input id="cat-name_en" value={values.name_en} onChange={set('name_en')} maxLength={100} className={inputClass(errors.name_en)}
            aria-invalid={errors.name_en ? 'true' : undefined} aria-describedby={errors.name_en ? 'cat-name_en-error' : undefined} />
        </Field>
        <Field id="cat-name_ja" label={s.nameJa} error={errors.name_ja}>
          <input id="cat-name_ja" lang="ja" value={values.name_ja} onChange={set('name_ja')} maxLength={100} className={inputClass(errors.name_ja)}
            aria-invalid={errors.name_ja ? 'true' : undefined} aria-describedby={errors.name_ja ? 'cat-name_ja-error' : undefined} />
        </Field>
        <label className="flex items-start gap-3 min-h-[44px] text-sm">
          <input type="checkbox" checked={values.is_active} onChange={set('is_active')} className="mt-0.5 w-5 h-5 accent-brand" />
          <span><strong>{s.showInForm}</strong><br /><span className="text-gray-500 text-[13px]">{s.showInFormHint(category.claims)}</span></span>
        </label>
      </form>
    </Dialog>
  );
}

function AddCategory({ onSaved }) {
  const api = useApi();
  const [values, setValues] = useState({ name_en: '', name_ja: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function add(event) {
    event.preventDefault();
    const local = {};
    if (!values.name_en.trim()) local.name_en = s.errors.nameEn;
    if (!values.name_ja.trim()) local.name_ja = s.errors.nameJa;
    setErrors(local);
    if (Object.keys(local).length) return;
    setBusy(true);
    try {
      onSaved(await api('/categories', { method: 'POST', body: values }), s.categoryAdded(values.name_en.trim()));
      setValues({ name_en: '', name_ja: '' });
    } catch (error) {
      setErrors(error.fields?.length ? fieldErrors(error) : { name_en: s.saveFailed });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={add} noValidate className="flex flex-wrap items-start gap-3 px-4 sm:px-6 py-4 border-t border-gray-200">
      <div className="flex-[1_1_180px]">
        <Field id="new-name_en" label={s.newNameEn} error={errors.name_en}>
          <input id="new-name_en" value={values.name_en} onChange={(e) => setValues({ ...values, name_en: e.target.value })} maxLength={100}
            placeholder={s.newNameEnPlaceholder} className={inputClass(errors.name_en)}
            aria-invalid={errors.name_en ? 'true' : undefined} aria-describedby={errors.name_en ? 'new-name_en-error' : undefined} />
        </Field>
      </div>
      <div className="flex-[1_1_180px]">
        <Field id="new-name_ja" label={s.newNameJa} error={errors.name_ja}>
          <input id="new-name_ja" lang="ja" value={values.name_ja} onChange={(e) => setValues({ ...values, name_ja: e.target.value })} maxLength={100}
            placeholder={s.newNameJaPlaceholder} className={inputClass(errors.name_ja)}
            aria-invalid={errors.name_ja ? 'true' : undefined} aria-describedby={errors.name_ja ? 'new-name_ja-error' : undefined} />
        </Field>
      </div>
      <button type="submit" disabled={busy} className={`${primary} w-full sm:w-auto sm:mt-[22px]`}>{busy ? s.saving : s.add}</button>
    </form>
  );
}

export default function Settings() {
  const api = useApi();
  const [staff, setStaff] = useState(null);
  const [categories, setCategories] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setError('');
    Promise.all([api('/staff'), api('/categories')])
      .then(([staffRows, categoryRows]) => { setStaff(staffRows); setCategories(categoryRows); })
      .catch(() => setError(s.loadFailed));
  }, [api, reload]);

  const close = () => setDialog(null);
  const staffSaved = (rows, text) => { setStaff(rows); setDialog(null); setNotice(text); };
  const categoriesSaved = (rows, text) => { setCategories(rows); setDialog(null); setNotice(text); };

  const heading = (
    <div>
      <h1 className="text-2xl leading-[1.4] font-bold">{s.title}</h1>
      <p className="mt-1 text-sm text-gray-600">{s.subtitle}</p>
    </div>
  );
  if (error) return <>{heading}<p role="alert" className="text-sm text-red-700">{error} <button type="button" onClick={() => setReload((n) => n + 1)} className="underline font-bold">{t.claims.retry}</button></p></>;
  if (!staff || !categories) return <>{heading}<p className="text-sm text-gray-600">{t.loading}</p></>;

  const active = staff.filter((u) => u.role === 'staff' && u.is_active).length;
  const inactive = staff.filter((u) => u.role === 'staff' && !u.is_active).length;

  return (
    <>
      {heading}
      {notice && <p role="status" className="px-4 py-2.5 rounded-lg bg-green-50 border border-green-200 text-sm text-green-800">{notice}</p>}

      <section className={card}>
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="text-base font-bold">{s.staffTitle}</h2>
            <p className="text-xs text-gray-500">{s.staffCount(active, inactive)}</p>
          </div>
          <button type="button" onClick={() => setDialog({ kind: 'staff' })} className={`${primary} w-full sm:w-auto`}>{s.addStaff}</button>
        </header>
        <div className="relative overflow-x-auto">
          <table className="crm-table w-full min-w-[720px] border-separate border-spacing-0 text-sm text-left">
            <thead>
              <tr className="text-xs">
                {[s.name, s.email, s.loginId, s.role, s.openClaims, s.status].map((h) => <th key={h} scope="col" className="font-bold px-4 py-2.5 border-b border-gray-200 whitespace-nowrap">{h}</th>)}
                <th scope="col" className="px-4 py-2.5 border-b border-gray-200"><span className="sr-only">{s.actions}</span></th>
              </tr>
            </thead>
            <tbody>
              {staff.map((u) => (
                <tr key={u.id} className={u.is_active ? '' : 'text-gray-500'}>
                  <th scope="row" className="px-4 py-3 border-b border-gray-100 font-medium whitespace-nowrap">{u.name}</th>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap">{u.email}</td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap">{u.login_id}</td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap">{t.roles[u.role]}</td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap">
                    {u.open_claims === null ? '—' : <>{u.open_claims}{u.overdue_claims > 0 && <span className="text-red-700 font-bold"> {s.overdueCount(u.overdue_claims)}</span>}</>}
                  </td>
                  <td className="px-4 py-3 border-b border-gray-100 whitespace-nowrap">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${u.is_active ? 'bg-green-50 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{u.is_active ? s.activeLabel : s.inactiveLabel}</span>
                  </td>
                  <td className="px-4 py-2 border-b border-gray-100 text-right">
                    {u.editable && (
                      <button type="button" onClick={() => setDialog({ kind: 'staff', item: u })} aria-label={s.editStaff(u.name)}
                        className="min-h-[36px] px-3.5 rounded-full border-[1.5px] border-line-strong text-[13px] font-bold text-gray-700 hover:bg-gray-50">{s.edit}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex flex-wrap gap-5 items-start">
        <section className={`flex-[999_1_480px] ${card}`}>
          <header className="px-4 sm:px-6 py-4 border-b border-gray-200">
            <h2 className="text-base font-bold">{s.categoriesTitle}</h2>
            <p className="text-xs text-gray-500">{s.categoriesHelp}</p>
          </header>
          <ul className="list-none">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-gray-100 text-sm">
                <span className={`min-w-0 break-words ${c.is_active ? '' : 'text-gray-500'}`}>
                  {c.name_en} <span lang="ja" className="text-gray-500">· {c.name_ja}</span>
                  {!c.is_active && <span className="ml-2 inline-block rounded-full bg-gray-100 text-gray-600 px-2 py-0.5 text-xs font-bold">{s.hidden}</span>}
                </span>
                <button type="button" onClick={() => setDialog({ kind: 'category', item: c })} aria-label={s.editCategory(c.name_en)}
                  className="min-h-[36px] px-3.5 rounded-full border-[1.5px] border-line-strong text-[13px] font-bold text-gray-700 hover:bg-gray-50">{s.edit}</button>
              </li>
            ))}
          </ul>
          <AddCategory onSaved={categoriesSaved} />
        </section>

        <section className={`flex-[1_1_320px] ${card}`}>
          <header className="px-4 sm:px-6 py-4 border-b border-gray-200">
            <h2 className="text-base font-bold">{s.rulesTitle}</h2>
            <p className="text-xs text-gray-500">{s.rulesHelp}</p>
          </header>
          <dl className="px-4 sm:px-6 py-4 text-sm">
            {s.rules.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4 py-2 border-b border-gray-100">
                <dt className="text-gray-600">{term}</dt><dd className="font-bold whitespace-nowrap">{value}</dd>
              </div>
            ))}
            <p className="pt-3 text-xs text-gray-500 leading-5">{s.rulesNote}</p>
          </dl>
        </section>
      </div>

      {dialog?.kind === 'staff' && <StaffDialog staff={dialog.item} onClose={close} onSaved={staffSaved} />}
      {dialog?.kind === 'category' && <CategoryDialog category={dialog.item} onClose={close} onSaved={categoriesSaved} />}
    </>
  );
}
