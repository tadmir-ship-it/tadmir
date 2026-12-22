// Date and duration text for claims. The API sends UTC times ending in Z; these show browser local time.
const pad = (n) => String(n).padStart(2, '0');

export function shortDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fullDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function shortDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

// "3 hours", "2 days", "45 minutes": how long ago a deadline passed.
export function durationSince(iso, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.floor(hours / 24);
  return `${days} days`;
}

// "1 day 4 hours", "3 hours", "45 minutes": a length of time for overdue and time-left columns.
export function spanText(ms) {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'}`;
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  return `${days} day${days === 1 ? '' : 's'}${rest ? ` ${rest} hour${rest === 1 ? '' : 's'}` : ''}`;
}

// Average resolution time from hours: "< 1 hour", "18.5 hours" below a day, otherwise "2.6 days".
export function averageText(hours) {
  if (hours === null || hours === undefined) return null;
  if (hours < 1) return { value: '< 1', unit: 'hour' };
  return hours < 24 ? { value: hours.toFixed(1), unit: 'hours' } : { value: (hours / 24).toFixed(1), unit: 'days' };
}
