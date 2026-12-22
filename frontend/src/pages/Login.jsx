import {
  ArrowRight, Check, Clock, Eye, EyeOff, Headset, Lock, ShieldCheck, Sparkles, User,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { homePath, useAuth } from '../auth.jsx';
import t from '../i18n/index.js';
import AccountPicker from '../components/AccountPicker.jsx';
import LanguageToggle from '../components/LanguageToggle.jsx';

// Login screen in the layout of the login design artifact, in the app's own brand (#0A3ECC, headset logo).
// "Keep me signed in", "Forgot password" and the footer links are shown as in the design but are not
// available yet: choosing them only shows a short note. Sign-in itself is the ID + password check.

function Field({ htmlFor, label, icon: Icon, children }) {
  return (
    <div className="relative flex items-center gap-3 min-h-[56px] rounded-[14px] border-[1.5px] border-line-strong bg-white pl-2 pr-1.5 box-border focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-soft">
      <label htmlFor={htmlFor} className="absolute left-3 -top-[10px] px-1.5 bg-white text-xs leading-[18px] font-bold text-ink-3">{label}</label>
      <span className="shrink-0 w-[38px] h-[38px] rounded-[10px] bg-[#F1F5FD] text-brand flex items-center justify-center">
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="flex-1 min-w-0 flex items-center">{children}</div>
    </div>
  );
}

function Chip({ icon: Icon, tone, children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full pl-2 pr-2.5 py-1 text-[11.5px] font-bold whitespace-nowrap ${tone}`}>
      <Icon size={13} aria-hidden="true" />{children}
    </span>
  );
}

// Left panel (hidden on phones): badge, headline, an illustrative sample card with an AI suggestion, checks.
function Intro() {
  const tiles = [
    [t.login.sampleOpen, '48', 'bg-brand-soft', 'text-brand-dark'],
    [t.login.sampleOnTime, '92%', 'bg-[#E6F4EA]', 'text-[#137333]'],
    [t.login.sampleToday, '7', 'bg-[#FEF7E0]', 'text-[#B06000]'],
  ];
  const bars = [32, 40, 36, 48, 44, 56];
  return (
    <section className="hidden md:flex flex-[1_1_520px] box-border items-center justify-center overflow-hidden px-14 py-16 bg-brand-dark text-white bg-[radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1.2px)] bg-[length:22px_22px]">
      <div className="w-full max-w-[560px] flex flex-col gap-[26px]">
        <span className="self-start inline-flex items-center gap-2 rounded-full bg-white text-[#3949C8] pl-1.5 pr-3.5 py-1 text-[12.5px] font-bold">
          <span className="w-[22px] h-[22px] rounded-full bg-[#3949C8] text-white flex items-center justify-center"><Sparkles size={13} aria-hidden="true" /></span>
          {t.login.heroBadge}
        </span>
        <div>
          <h1 className="m-0 text-[40px] leading-[1.3] font-bold tracking-[0.01em] whitespace-pre-line">{t.login.heroTitle}</h1>
          <p className="mt-3.5 mb-0 text-[15.5px] leading-[1.85] text-blue-50">{t.login.heroText}</p>
        </div>
        <div className="relative pb-24">
          <div className="bg-white text-ink rounded-[20px] p-[18px] shadow-[0_18px_40px_rgba(8,40,100,0.32)] flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-bold">{t.login.sampleTitle}</span>
              <span className="rounded-full bg-[#F1F3F4] text-ink-2 text-[10.5px] font-bold px-2 py-px">{t.login.sample}</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {tiles.map(([label, value, bg, fg]) => (
                <div key={label} className={`rounded-xl px-3 py-2.5 ${bg}`}>
                  <div className="text-[11.5px] text-ink-3">{label}</div>
                  <div className={`text-[19px] font-bold tabular-nums ${fg}`}>{value}</div>
                </div>
              ))}
            </div>
            <svg viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true" className="block w-full h-[70px]">
              {bars.map((h, i) => <rect key={i} x={6 + i * 38} y={70 - h} width="26" height={h} rx="4" fill="#D6E0FA" />)}
              <rect x="234" y="6" width="26" height="64" rx="4" fill="#0A3ECC" />
              <rect x="272" y="18" width="22" height="52" rx="4" fill="#FDD663" />
            </svg>
          </div>
          <div className="absolute -right-1.5 bottom-0 w-[300px] max-w-[82%] box-border bg-white text-ink rounded-2xl px-3.5 py-3 shadow-[0_14px_32px_rgba(8,40,100,0.30)] flex gap-2.5 items-start">
            <span className="shrink-0 w-7 h-7 rounded-[9px] bg-[#3949C8] text-white flex items-center justify-center"><Sparkles size={15} aria-hidden="true" /></span>
            <div className="text-[12.5px] leading-[1.65]">
              <div className="font-bold text-[#3949C8] text-[11.5px]">{t.login.aiTitle}</div>
              {t.login.aiText}
            </div>
          </div>
        </div>
        <ul className="m-0 p-0 list-none flex flex-wrap gap-x-[22px] gap-y-2.5 text-[13px] text-blue-50">
          {[t.login.pointBriefing, t.login.pointRisk, t.login.pointLog].map((text) => (
            <li key={text} className="inline-flex items-center gap-[7px]"><Check size={16} aria-hidden="true" className="text-white" />{text}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// Static decoration behind the sign-in card: soft colour glows, a fading dot grid, thin rings and a few
// sample chips (illustration only, hidden on phones). No animation.
function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[linear-gradient(160deg,#F6F8FC_0%,#EDF2FD_55%,#F6F8FC_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(rgba(10,62,204,0.13)_1px,transparent_1.3px)] bg-[length:22px_22px] [mask-image:radial-gradient(70%_60%_at_50%_50%,#000_30%,transparent_80%)]" />
      <div className="absolute -top-32 -right-24 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(10,62,204,0.18),transparent_68%)]" />
      <div className="absolute -bottom-36 -left-28 w-[440px] h-[440px] rounded-full bg-[radial-gradient(circle,rgba(253,214,99,0.30),transparent_68%)]" />
      <div className="hidden md:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[620px] rounded-full border border-[rgba(10,62,204,0.10)]" />
      <div className="hidden md:block absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full border border-dashed border-[rgba(10,62,204,0.08)]" />
      <div className="hidden xl:flex absolute top-[14%] left-[7%] items-center gap-2 rounded-2xl bg-white/90 border border-line px-3 py-2 shadow-[0_10px_24px_rgba(16,24,40,0.08)] -rotate-3">
        <span className="w-7 h-7 rounded-lg bg-[#E6F4EA] text-[#137333] flex items-center justify-center"><Check size={15} /></span>
        <span className="text-[11.5px] leading-tight text-ink-2"><b className="block text-ink text-[12px]">CLM-2026-0012</b>{t.login.sampleOnTime}</span>
      </div>
      <div className="hidden xl:flex absolute bottom-[16%] right-[6%] items-center gap-2 rounded-2xl bg-white/90 border border-line px-3 py-2 shadow-[0_10px_24px_rgba(16,24,40,0.08)] rotate-2">
        <span className="w-7 h-7 rounded-lg bg-[#FEF7E0] text-[#B06000] flex items-center justify-center"><Clock size={15} /></span>
        <span className="text-[11.5px] leading-tight text-ink-2"><b className="block text-ink text-[12px]">7</b>{t.login.sampleToday}</span>
      </div>
      <div className="hidden xl:block absolute top-[22%] right-[10%] w-14 h-14 rounded-2xl border-2 border-[rgba(10,62,204,0.14)] rotate-12" />
      <div className="hidden xl:block absolute bottom-[24%] left-[11%] w-3 h-3 rounded-full bg-brand/30" />
      <div className="hidden xl:block absolute top-[40%] left-[5%] w-2 h-2 rounded-full bg-[#FDD663]" />
    </div>
  );
}

export default function Login() {
  const { user, login, sessionEnded } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [keep, setKeep] = useState(true);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef(null);

  if (user) return <Navigate to={homePath(user)} replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNote('');
    try {
      await login(loginId.trim(), password);
    } catch (err) {
      setError(err.status === 429 ? 'locked' : err.status === 401 || err.status === 422 ? 'invalid' : 'failed');
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  const unavailable = (text) => (event) => { event.preventDefault(); setError(''); setNote(text); };
  const bare = 'w-full h-12 border-0 bg-transparent text-[15px] text-ink placeholder:text-[#9AA0A6] focus:outline-none';
  const footerLinks = [t.login.footerTerms, t.login.footerPrivacy, t.login.footerHelp, t.login.footerStatus];

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      <header className="bg-brand text-white">
        <div className="min-h-[64px] box-border px-3.5 sm:px-8 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="shrink-0 w-[34px] h-[34px] sm:w-10 sm:h-10 rounded-[10px] sm:rounded-xl bg-white text-brand flex items-center justify-center shadow-[0_1px_2px_rgba(8,40,100,0.25),0_4px_12px_rgba(8,40,100,0.22)]">
              <Headset size={22} aria-hidden="true" />
            </span>
            <span className="text-base sm:text-[19px] font-bold tracking-[0.02em] whitespace-nowrap">{t.appName}</span>
          </div>
          <div className="flex items-center gap-2">
            <a href="#help" onClick={unavailable(t.login.forgotHelp)}
              className="hidden sm:inline-flex items-center h-10 px-3 rounded-full text-white text-[13px] no-underline hover:bg-white/15">{t.login.help}</a>
            <LanguageToggle onBrand />
          </div>
        </div>
      </header>

      <div className="flex-[1_0_auto] flex flex-wrap">
        <Intro />
        <section className="relative isolate overflow-hidden flex-[1_1_460px] box-border px-4 sm:px-8 pt-5 pb-7 md:py-12 flex items-start md:items-center justify-center">
          <Backdrop />
          <div className="relative w-full max-w-[452px] flex flex-col gap-[18px]">
            <div aria-hidden="true" className="absolute -inset-x-6 -top-6 h-[420px] -z-10 rounded-[40px] bg-[radial-gradient(60%_60%_at_50%_40%,rgba(10,62,204,0.16),transparent_70%)] blur-2xl" />
            <div className="relative overflow-hidden bg-white border border-line rounded-[20px] sm:rounded-3xl px-5 pt-6 pb-[22px] sm:px-8 sm:pt-8 sm:pb-7 box-border shadow-[0_1px_2px_rgba(16,24,40,0.04),0_24px_60px_rgba(10,62,204,0.14)] flex flex-col gap-[22px]">
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#0A3ECC,#3949C8_55%,#FDD663)]" />
              <div>
                <h2 className="m-0 text-[28px] leading-[1.35] font-bold tracking-[0.01em]">{t.login.title}</h2>
                <p className="mt-1.5 mb-0 text-[13.5px] leading-[1.75] text-ink-2">{t.login.subtitle}</p>
              </div>
              {sessionEnded && !error && !note && (
                <p role="status" className="m-0 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm px-3 py-2">{t.login.sessionEnded}</p>
              )}
              {error && <p role="alert" className="m-0 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{t.login[error]}</p>}
              {note && !error && <p role="status" className="m-0 rounded-xl bg-brand-soft border border-[#C9D6F7] text-brand-dark text-sm px-3 py-2">{note}</p>}

              <form onSubmit={submit} noValidate className="flex flex-col gap-5 m-0 pt-1.5">
                <Field htmlFor="login-id" label={t.login.loginId} icon={User}>
                  <AccountPicker id="login-id" value={loginId} onChange={setLoginId} onPicked={() => passwordRef.current?.focus()}
                    inputClass={bare} placeholder={t.login.idPlaceholder} />
                </Field>
                <Field htmlFor="login-password" label={t.login.password} icon={Lock}>
                  <input id="login-password" ref={passwordRef} type={showPassword ? 'text' : 'password'} value={password}
                    onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required
                    placeholder={t.login.passwordPlaceholder} className={`${bare} min-w-0`} />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword}
                    aria-label={showPassword ? t.login.hideLabel : t.login.showLabel}
                    className="shrink-0 h-10 px-3 border-0 rounded-[10px] bg-[#F1F3F4] text-ink-3 text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap hover:bg-gray-200">
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    {showPassword ? t.login.hide : t.login.show}
                  </button>
                </Field>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  <label className="flex items-center gap-2.5 min-h-[32px] text-[13px] text-ink-3 cursor-pointer">
                    <input type="checkbox" role="switch" checked={keep} onChange={(e) => setKeep(e.target.checked)}
                      className="appearance-none shrink-0 w-9 h-5 m-0 rounded-full bg-[#BDC1C6] checked:bg-brand relative cursor-pointer after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-4 after:h-4 after:rounded-full after:bg-white after:shadow checked:after:left-[18px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2" />
                    {t.login.keepSignedIn}
                  </label>
                  <a href="#forgot" onClick={unavailable(t.login.forgotHelp)} className="text-[13px] font-bold text-brand no-underline hover:underline">{t.login.forgot}</a>
                </div>
                <button type="submit" disabled={busy || !loginId.trim() || !password}
                  className="h-[52px] rounded-[14px] border-0 bg-brand text-white font-bold text-[15.5px] flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_1px_2px_rgba(10,62,204,0.3),0_8px_20px_rgba(10,62,204,0.28)] hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none">
                  {busy ? t.login.submitting : t.login.submit}
                  {!busy && <ArrowRight size={18} aria-hidden="true" />}
                </button>
              </form>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <Chip icon={ShieldCheck} tone="bg-brand-soft text-brand-dark">{t.login.chipEncrypted}</Chip>
              <Chip icon={Lock} tone="bg-[#E6F4EA] text-[#137333]">{t.login.chipLock}</Chip>
              <Chip icon={Clock} tone="bg-[#FEF7E0] text-[#8A4B00]">{t.login.chipSession}</Chip>
            </div>
            <p className="m-0 text-center text-[12.5px] leading-[1.7] text-ink-2">
              {t.login.noAccount}<br />
              <a href="#trouble" onClick={unavailable(t.login.forgotHelp)} className="font-bold text-brand no-underline hover:underline">{t.login.trouble}</a>
            </p>
          </div>
        </section>
      </div>

      <footer className="border-t border-line-strong bg-white px-4 sm:px-8 py-3.5 flex flex-wrap justify-between gap-x-6 gap-y-2 text-[12.5px] text-ink-2">
        <span>© 2026 {t.appName}</span>
        <nav aria-label={t.login.help} className="flex flex-wrap gap-x-5 gap-y-2">
          {footerLinks.map((label) => (
            <a key={label} href="#info" onClick={unavailable(t.login.notAvailable)} className="text-brand no-underline hover:underline">{label}</a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
