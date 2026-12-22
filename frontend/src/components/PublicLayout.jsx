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
            <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white text-brand flex items-center justify-center shadow-[0_4px_12px_rgba(8,40,100,0.22)]">
              <Headset size={22} aria-hidden="true" />
            </span>
            <span className="text-base sm:text-[19px] font-bold tracking-[0.02em]">{t.publicForm.brand}</span>
          </div>
          <div className="flex items-center gap-2.5">
            {homeUrl && (
              <a href={homeUrl} className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-full border-0 hover:bg-white/15 text-white text-[13px] font-bold no-underline">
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
