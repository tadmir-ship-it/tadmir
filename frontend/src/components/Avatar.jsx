// Round initials badge for a person (customer or staff). Decorative: the name is always shown next to it.
export default function Avatar({ name }) {
  const letters = (name || '?').trim().split(/[\s()（）]+/).filter(Boolean).map((w) => [...w][0]).slice(0, 2).join('').toUpperCase();
  return (
    <span aria-hidden="true" className="w-7 h-7 shrink-0 rounded-full bg-[#EEF0FD] text-[#3949C8] text-[11px] font-bold flex items-center justify-center">
      {letters}
    </span>
  );
}
