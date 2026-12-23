// Small pieces shared by the dashboard cards.
export const card = 'sakura-card border border-line rounded-[20px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_6px_18px_rgba(60,64,67,0.06)] min-w-0';

export function CountChip({ children, tone = 'bg-brand-soft text-brand-dark' }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${tone}`}>{children}</span>;
}

export function Empty({ icon: Icon, tone, title, text }) {
  return (
    <div className="px-6 py-10 flex flex-col items-center text-center gap-2">
      <span className={`w-12 h-12 rounded-2xl flex items-center justify-center ${tone}`}><Icon size={22} aria-hidden="true" /></span>
      {title && <p className="m-0 text-sm font-bold text-ink">{title}</p>}
      <p className="m-0 text-[13px] text-ink-2 max-w-[360px]">{text}</p>
    </div>
  );
}
