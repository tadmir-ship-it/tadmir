import { Link } from 'react-router-dom';

// Number cards in the artifact style: one white card split into cells by thin lines. Each cell has a small
// icon tile, a label, a big value and a coloured chip with a short note. `to` makes the cell a link.
export const TONES = {
  brand: { tile: 'bg-brand-soft text-brand', value: 'text-ink', chip: 'bg-brand-soft text-brand-dark' },
  amber: { tile: 'bg-[#FEF7E0] text-[#A35200]', value: 'text-ink', chip: 'bg-[#FEF7E0] text-[#A35200]' },
  green: { tile: 'bg-[#E6F4EA] text-[#137333]', value: 'text-ink', chip: 'bg-[#E6F4EA] text-[#137333]' },
  slate: { tile: 'bg-[#F1F3F4] text-ink-3', value: 'text-ink', chip: 'bg-[#F1F3F4] text-ink-3' },
  red: { tile: 'bg-[#FCE8E6] text-[#C5221F]', value: 'text-[#C5221F]', chip: 'bg-[#FCE8E6] text-[#C5221F]' },
  cyan: { tile: 'bg-[#E4F7FB] text-[#00838F]', value: 'text-ink', chip: 'bg-[#E4F7FB] text-[#00838F]' },
};

export default function KpiStrip({ items, columns = 'lg:grid-cols-3 2xl:grid-cols-6' }) {
  return (
    <div className={`grid grid-cols-2 ${columns} bg-white border border-line rounded-[18px] overflow-hidden shadow-[0_1px_2px_rgba(60,64,67,0.05),0_4px_14px_rgba(60,64,67,0.05)]`}>
      {items.map(({ key, to, label, value, unit, note, icon: Icon, tone = 'brand' }) => {
        const c = TONES[tone];
        const body = (
          <>
            <span className="flex items-center gap-2 min-w-0">
              <span className={`shrink-0 w-7 h-7 sm:w-6 sm:h-6 rounded-[7px] flex items-center justify-center ${c.tile}`}><Icon size={15} aria-hidden="true" /></span>
              <span className="text-[12.5px] font-bold text-ink-2 truncate">{label}</span>
            </span>
            <span className={`block mt-1.5 sm:mt-1 text-[22px] sm:text-[24px] leading-[1.3] font-bold tabular-nums whitespace-nowrap ${c.value}`}>
              {value}{unit && <span className="text-sm ml-1">{unit}</span>}
            </span>
            {note && <span className={`self-start mt-1 rounded-full px-2 py-px text-[11.5px] font-bold ${c.chip}`}>{note}</span>}
          </>
        );
        const cell = 'min-w-0 flex flex-col px-4 py-3.5 sm:px-[22px] sm:py-4 shadow-[inset_1px_0_0_#EEF2F7,inset_0_1px_0_#EEF2F7] no-underline text-inherit';
        return to
          ? <Link key={key} to={to} className={`${cell} hover:bg-[#F6F9FE]`}>{body}</Link>
          : <div key={key} className={cell}>{body}</div>;
      })}
    </div>
  );
}
