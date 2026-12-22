import { Headset } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { homePath, useAuth } from '../auth.jsx';
import t from '../i18n/index.js';
import LanguageToggle from '../components/LanguageToggle.jsx';

export default function Login() {
  const { user, login, sessionEnded } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homePath(user)} replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(loginId.trim(), password);
    } catch (err) {
      setError(err.status === 401 || err.status === 422 ? 'invalid' : 'failed');
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex justify-end mb-4"><LanguageToggle /></div>
        <div className="flex items-center justify-center gap-3 mb-6">
          <span className="w-11 h-11 rounded-full bg-brand text-white flex items-center justify-center">
            <Headset size={24} aria-hidden="true" />
          </span>
          <span className="text-xl font-bold text-gray-900">{t.appName}</span>
        </div>
        <form onSubmit={submit} noValidate className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 sm:p-8 flex flex-col gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{t.login.title}</h1>
            <p className="mt-1 text-sm text-gray-600">{t.login.subtitle}</p>
          </div>
          {sessionEnded && !error && (
            <p role="status" className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm px-3 py-2">{t.login.sessionEnded}</p>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2">{t.login[error]}</p>
          )}
          <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
            {t.login.loginId}
            <input value={loginId} onChange={(e) => setLoginId(e.target.value)} autoComplete="username" required
              autoCapitalize="none" spellCheck="false"
              className="h-11 rounded-lg border border-gray-300 px-3 font-normal text-base focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-bold text-gray-700">
            {t.login.password}
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required
              className="h-11 rounded-lg border border-gray-300 px-3 font-normal text-base focus:outline-none focus:ring-2 focus:ring-brand focus:border-brand" />
          </label>
          <button type="submit" disabled={busy || !loginId.trim() || !password}
            className="h-11 rounded-lg bg-brand text-white font-bold hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed">
            {busy ? t.login.submitting : t.login.submit}
          </button>
        </form>
      </div>
    </main>
  );
}
