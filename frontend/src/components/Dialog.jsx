import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import t from '../i18n/index.js';

// Modal dialog: focus moves inside on open and back on close; Escape closes; the body scrolls on small screens
// while the buttons stay at the bottom.
export default function Dialog({ title, onClose, children, footer }) {
  const box = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // Runs once per opening: focusing again on every render would jump the cursor while typing.
  useEffect(() => {
    const opener = document.activeElement;
    (box.current?.querySelector('form input, form select, form textarea') ?? box.current?.querySelector('button'))?.focus();
    const onKey = (event) => { if (event.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-gray-900/40 p-0 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="dialog-title"
        className="w-full sm:max-w-lg max-h-[92vh] sm:max-h-[85vh] flex flex-col bg-white rounded-t-[20px] sm:rounded-[20px] shadow-xl">
        <header className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-gray-200">
          <h2 id="dialog-title" className="text-base font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t.close} className="w-10 h-10 -mr-2 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">{children}</div>
        <footer className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-5 sm:px-6 py-4 border-t border-gray-200">{footer}</footer>
      </div>
    </div>
  );
}
