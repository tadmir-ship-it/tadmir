import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PublicLayout from '../components/PublicLayout.jsx';
import Recaptcha from '../components/Recaptcha.jsx';
import t, { categoryName, getLanguage } from '../i18n/index.js';
import { request } from '../services/api.js';
import { validateClaimValues } from '../services/claimRules.js';

const f = t.publicForm;
const EMPTY = { name: '', email: '', phone: '', category_id: '', order_number: '', description: '' };
// Messages are kept as keys of t.publicForm (e.g. 'errors.name') so they follow a language switch.
const MESSAGES = {
  name: { missing: 'errors.name' },
  email: { missing: 'errors.email', format: 'errors.emailFormat' },
  category_id: { missing: 'errors.category' },
  description: { missing: 'errors.description' },
};
const say = (key) => (key ? key.split('.').reduce((node, part) => node?.[part], f) ?? key : key);

function validateClaim(values) {
  return Object.fromEntries(Object.entries(validateClaimValues(values)).map(([field, code]) => [field, MESSAGES[field][code]]));
}

const inputClass = (error) => `h-11 box-border border rounded-lg px-3 font-normal text-base sm:text-sm focus:outline-none focus:ring-2 ${
  error ? 'border-red-500 focus:ring-red-300' : 'border-gray-300 focus:ring-brand focus:border-brand'}`;

function Field({ label, required, hint, error, className = '', children }) {
  return (
    <label className={`flex flex-col gap-1.5 font-bold text-gray-700 ${className}`}>
      <span>{label}{required && <span className="font-normal text-red-700"> {f.required}{hint ? ` · ${hint}` : ''}</span>}</span>
      {children}
      {error && <span className="font-normal text-sm text-red-700">{say(error)}</span>}
    </label>
  );
}

export function usePublicConfig() {
  const [config, setConfig] = useState({ recaptcha_site_key: '', home_url: '' });
  useEffect(() => { request('/public/config').then(setConfig).catch(() => {}); }, []);
  return config;
}

export default function ClaimForm() {
  const navigate = useNavigate();
  const config = usePublicConfig();
  const [categories, setCategories] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [token, setToken] = useState('');
  const [captchaReset, setCaptchaReset] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    request('/public/categories').then(setCategories).catch(() => { setCategories([]); setLoadError('loadFailed'); });
  }, []);

  const set = (name) => (event) => {
    setValues((v) => ({ ...v, [name]: event.target.value }));
    if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    const found = validateClaim(values);
    if (!token) found.captcha = 'errors.captcha';
    setErrors(found);
    if (Object.keys(found).length) {
      setFormError('errors.summary');
      document.getElementById(`field-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      const body = { ...values, category_id: Number(values.category_id), captcha_token: token, language: getLanguage() };
      const created = await request('/public/claims', { method: 'POST', body });
      navigate('/claim/submitted', { state: created, replace: true });
    } catch (error) {
      if (error.code === 'VALIDATION_ERROR') {
        const fieldErrors = {};
        for (const item of error.fields) fieldErrors[item.field] = f.serverErrors[item.field] ? `serverErrors.${item.field}` : item.message;
        setErrors(fieldErrors);
        setFormError('errors.summary');
      } else if (error.code === 'CAPTCHA_FAILED') {
        setErrors({ captcha: 'errors.captcha' });
        setFormError('errors.captchaFailed');
      } else {
        setFormError('errors.server');
      }
      // A CAPTCHA token works once: show a fresh check before the next try.
      setToken('');
      setCaptchaReset((n) => n + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PublicLayout homeUrl={config.home_url}>
      <main className="w-full max-w-[880px] mx-auto box-border px-4 sm:px-6 pt-8 sm:pt-10 pb-14 flex flex-col gap-6">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold">{f.title}</h1>
          <p className="mt-2 text-[15px] leading-7 text-gray-700">{f.intro}</p>
        </div>
        <form onSubmit={submit} noValidate
          className="bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] p-5 sm:p-7 flex flex-col gap-[22px] text-sm">
          {(formError || loadError) && (
            <p role="alert" className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-3 py-2">{say(formError || loadError)}</p>
          )}
          <fieldset className="m-0 p-0 border-0 flex flex-col gap-4">
            <legend className="pb-3 text-base font-bold">{f.yourDetails}</legend>
            <div className="flex flex-wrap gap-4">
              <Field label={f.name} required error={errors.name} className="flex-[1_1_240px]">
                <input id="field-name" value={values.name} onChange={set('name')} autoComplete="name" maxLength={100}
                  aria-invalid={!!errors.name} className={inputClass(errors.name)} />
              </Field>
              <Field label={f.email} required hint={f.emailHint} error={errors.email} className="flex-[1_1_240px]">
                <input id="field-email" type="email" value={values.email} onChange={set('email')} autoComplete="email" maxLength={254}
                  aria-invalid={!!errors.email} className={inputClass(errors.email)} />
              </Field>
            </div>
            <Field label={f.phone} error={errors.phone} className="max-w-[360px]">
              <input id="field-phone" type="tel" value={values.phone} onChange={set('phone')} autoComplete="tel" maxLength={30}
                className={inputClass(errors.phone)} />
            </Field>
          </fieldset>

          <fieldset className="m-0 pt-[22px] px-0 pb-0 border-0 border-t border-gray-200 flex flex-col gap-4">
            <legend className="pb-3 text-base font-bold float-left w-full">{f.aboutProblem}</legend>
            <div className="flex flex-wrap gap-4">
              <Field label={f.category} required error={errors.category_id} className="flex-[1_1_240px]">
                <select id="field-category_id" value={values.category_id} onChange={set('category_id')} disabled={!categories}
                  aria-invalid={!!errors.category_id} className={`${inputClass(errors.category_id)} bg-white px-2.5`}>
                  <option value="">{categories ? f.chooseCategory : t.loading}</option>
                  {categories?.map((c) => <option key={c.id} value={c.id}>{categoryName(c)}</option>)}
                </select>
              </Field>
              <Field label={f.orderNumber} error={errors.order_number} className="flex-[1_1_240px]">
                <input id="field-order_number" value={values.order_number} onChange={set('order_number')} maxLength={100}
                  placeholder={f.orderPlaceholder} className={inputClass(errors.order_number)} />
              </Field>
            </div>
            <Field label={f.description} required error={errors.description}>
              <textarea id="field-description" rows={6} value={values.description} onChange={set('description')} maxLength={5000}
                placeholder={f.descriptionPlaceholder} aria-invalid={!!errors.description}
                className={`box-border w-full border rounded-lg px-3 py-2.5 font-normal text-base sm:text-sm leading-relaxed resize-y focus:outline-none focus:ring-2 ${
                  errors.description ? 'border-red-500 focus:ring-red-300' : 'border-gray-300 focus:ring-brand focus:border-brand'}`} />
            </Field>
          </fieldset>

          <div id="field-captcha" tabIndex={-1} className="pt-[22px] border-t border-gray-200 flex flex-col gap-2 focus:outline-none">
            <span className="font-bold text-gray-700">{f.spamCheck} <span className="font-normal text-red-700">{f.required}</span></span>
            <Recaptcha siteKey={config.recaptcha_site_key} onToken={(value) => { setToken(value); if (value) setErrors((e) => ({ ...e, captcha: undefined })); }}
              onLoadError={() => setFormError('errors.captchaLoad')} resetKey={captchaReset} />
            {errors.captcha && <span className="text-sm text-red-700">{say(errors.captcha)}</span>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-[22px] border-t border-gray-200">
            <p className="m-0 flex-[1_1_320px] text-[13px] leading-relaxed text-gray-600">{f.privacy}</p>
            <button type="submit" disabled={busy}
              className="inline-flex items-center justify-center min-h-[48px] px-7 rounded-full bg-brand text-white text-[15px] font-bold hover:bg-brand-dark disabled:opacity-60 disabled:cursor-wait w-full sm:w-auto">
              {busy ? f.submitting : f.submit}
            </button>
          </div>
        </form>
      </main>
    </PublicLayout>
  );
}
