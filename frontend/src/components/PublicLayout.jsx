import { Headset, Home } from 'lucide-react';
import t from '../i18n/index.js';
import LanguageToggle from './LanguageToggle.jsx';

// Header for the public customer pages: logo, "Customer Support" and a Home link to the company website.
export default function PublicLayout({ homeUrl, children }) {
  return (
    <div className="min-h-screen bg-page text-gray-900 flex flex-col">
      <header className="bg-brand text-white">
        <div className="max-w-[880px] mx-auto box-border px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-white text-brand flex items-center justify-center">
              <Headset size={20} aria-hidden="true" />
            </span>
            <span className="text-base font-bold">{t.publicForm.brand}</span>
          </div>
          <div className="flex items-center gap-2.5">
            {homeUrl && (
              <a href={homeUrl} className="inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-full border border-white/60 text-white text-[13px] font-bold no-underline hover:bg-white/10">
                <Home size={16} aria-hidden="true" />{t.publicForm.home}
              </a>
            )}
            <LanguageToggle onBrand />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
