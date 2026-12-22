import { Check } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import PublicLayout from '../components/PublicLayout.jsx';
import t from '../i18n/index.js';
import { usePublicConfig } from './ClaimForm.jsx';

const f = t.publicForm;

export default function ClaimSubmitted() {
  const { state } = useLocation();
  const config = usePublicConfig();
  // Opened directly (no submission in this visit): go back to the form.
  if (!state?.claim_number) return <Navigate to="/claim" replace />;

  return (
    <PublicLayout homeUrl={config.home_url}>
      <main className="w-full max-w-[640px] mx-auto box-border px-4 sm:px-6 py-10 sm:py-14">
        <section className="bg-white border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] px-5 sm:px-8 py-10 flex flex-col items-center gap-4 text-center">
          <span className="w-14 h-14 rounded-full bg-green-50 text-green-800 flex items-center justify-center">
            <Check size={28} aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold">{f.thanks}</h1>
          <div className="flex flex-col gap-1 px-7 py-3.5 rounded-[10px] bg-brand-soft">
            <span className="text-xs font-bold text-gray-700">{f.yourNumber}</span>
            <span className="text-2xl font-bold tracking-[0.04em] text-brand">{state.claim_number}</span>
          </div>
          <p className="text-[15px] leading-7 text-gray-700 break-words">
            {f.sentTo} <strong>{state.email}</strong>{f.sentToEnd} {f.nextSteps}
          </p>
          <p className="text-[13px] leading-relaxed text-gray-600">{f.noEmail}</p>
          <Link to="/claim" className="mt-2 inline-flex items-center min-h-[44px] px-5 rounded-full border border-brand text-brand text-sm font-bold no-underline hover:bg-brand-soft">
            {f.another}
          </Link>
        </section>
      </main>
    </PublicLayout>
  );
}
