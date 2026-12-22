import t, { LANGUAGES, setLanguage, useLanguage } from '../i18n/index.js';

// EN / 日本語 switch (FR-20). `onBrand` is the white-on-blue version for the customer pages' header.
export default function LanguageToggle({ onBrand = false }) {
  const lang = useLanguage();
  const group = onBrand ? 'bg-white/15' : 'bg-[#EBEDF1]';
  const button = (on) => {
    if (on) return `bg-white text-brand font-bold ${onBrand ? '' : 'shadow-[0_1px_2px_rgba(16,24,40,0.08)]'}`;
    return `bg-transparent font-normal ${onBrand ? 'text-white hover:bg-white/10' : 'text-gray-700 hover:bg-white/60'}`;
  };
  return (
    <div role="group" aria-label={t.language.label} className={`flex items-center gap-0.5 h-11 sm:h-9 box-border rounded-full p-[3px] shrink-0 ${group}`}>
      {LANGUAGES.map((code) => (
        <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLanguage(code)}
          className={`h-full rounded-full px-3 text-[13px] whitespace-nowrap border-0 cursor-pointer ${button(lang === code)}`}>
          {t.language[code]}
        </button>
      ))}
    </div>
  );
}
