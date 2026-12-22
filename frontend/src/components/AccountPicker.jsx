import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import t from '../i18n/index.js';
import { request } from '../services/api.js';

// ID box on the sign-in page: typing works as before, and a click opens a list of active accounts.
// Picking one fills the ID and moves to the password; the password is still required.
export default function AccountPicker({ id, value, onChange, onPicked, inputClass, placeholder }) {
  const listId = useId();
  const [accounts, setAccounts] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    request('/auth/accounts').then(setAccounts).catch(() => setAccounts([])); // without the list it is a plain ID box
  }, []);

  const q = value.trim().toLowerCase();
  const shown = accounts.filter((a) => !q || a.login_id.toLowerCase().includes(q) || a.name.toLowerCase().includes(q));
  const expanded = open && accounts.length > 0;

  function pick(account) {
    onChange(account.login_id);
    setOpen(false);
    setActive(-1);
    onPicked();
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { setOpen(true); return; }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (shown.length ? (i + step + shown.length) % shown.length : -1));
    } else if (event.key === 'Enter' && expanded && active >= 0 && shown[active]) {
      event.preventDefault(); // choose the account instead of submitting the form
      pick(shown[active]);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div className="relative w-full">
      <input id={id} value={value} placeholder={placeholder} required autoCapitalize="none" spellCheck="false" autoComplete="off"
        role="combobox" aria-autocomplete="list" aria-expanded={expanded} aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onClick={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
        className={`${inputClass} w-full box-border pr-10`} />
      <ChevronDown size={18} aria-hidden="true" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
      {expanded && (
        <ul id={listId} role="listbox" aria-label={t.login.accounts}
          className="absolute z-10 left-0 right-0 mt-1 max-h-64 overflow-y-auto m-0 p-1 list-none bg-white border border-gray-200 rounded-lg shadow-lg font-normal">
          {shown.length === 0 && <li className="px-3 py-2.5 text-sm text-gray-500">{t.login.noMatch}</li>}
          {shown.map((a, i) => (
            <li key={a.login_id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} onClick={() => pick(a)} onMouseEnter={() => setActive(i)}
              className={`min-h-[44px] px-3 py-2 rounded-md cursor-pointer flex flex-col justify-center ${i === active ? 'bg-blue-50' : ''}`}>
              <span className="text-sm text-gray-900">{a.name} <span className="text-xs text-gray-500">· {t.roles[a.role] ?? a.role}</span></span>
              <span className="text-xs text-gray-500">{a.login_id}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
