// Card header in one style everywhere: icon tile, title, help text and an optional chip / link on the right.
export default function CardHeader({ icon: Icon, tone = 'bg-brand-soft text-brand', title, help, right }) {
  return (
    <header className="flex flex-wrap items-center gap-3 px-4 sm:px-6 py-4 border-b border-line-soft">
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}><Icon size={19} aria-hidden="true" /></span>
      <div className="flex-1 min-w-0">
        <h2 className="text-base font-bold leading-snug">{title}</h2>
        {help && <p className="text-xs text-ink-2 mt-0.5">{help}</p>}
      </div>
      {right}
    </header>
  );
}
