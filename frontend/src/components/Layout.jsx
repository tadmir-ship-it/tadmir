import { ChevronDown, ExternalLink, FileText, Headset, History, LayoutGrid, LogOut, Menu, Users, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import t from '../i18n/index.js';
import LanguageToggle from './LanguageToggle.jsx';

const itemBase = 'flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-lg text-sm no-underline';
const itemClass = ({ isActive }) => `${itemBase} ${isActive ? 'bg-white/15 text-white font-bold' : 'text-white/90 font-medium hover:bg-white/10'}`;

function menuFor(user) {
  const manager = user.role === 'manager';
  const claims = manager
    ? [{ to: '/dashboard', label: t.menu.dashboard, icon: LayoutGrid }, { to: '/claims', label: t.menu.claims, icon: FileText }]
    : [{ to: '/my-claims', label: t.menu.myClaims, icon: FileText }];
  const managerItems = manager
    ? [{ to: '/settings', label: t.menu.settings, icon: Users }, { to: '/modified-log', label: t.menu.modifiedLog, icon: History }]
    : [];
  return { claims, managerItems, manager };
}

function Sidebar({ user, onNavigate }) {
  const { claims, managerItems, manager } = menuFor(user);
  return (
    <nav aria-label={t.menu.main} className="w-64 min-h-full box-border px-3 py-4 bg-brand text-white flex flex-col">
      <div className="flex items-center gap-2.5 px-1.5">
        <span className="w-9 h-9 rounded-full bg-white text-brand flex items-center justify-center shrink-0">
          <Headset size={20} aria-hidden="true" />
        </span>
        <span className="text-sm font-bold whitespace-nowrap">{t.appName}</span>
      </div>
      <p className="mt-7 mb-2 px-3 text-[11px] font-bold tracking-[0.08em] text-white/80">{t.menu.claimsSection}</p>
      <div className="flex flex-col gap-1">
        {claims.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={itemClass} onClick={onNavigate}><Icon size={16} aria-hidden="true" />{label}</NavLink>
        ))}
      </div>
      {manager && (
        <>
          <p className="mt-6 mb-2 px-3 text-[11px] font-bold tracking-[0.08em] text-white/80">{t.menu.managerSection}</p>
          <div className="flex flex-col gap-1">
            {managerItems.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={itemClass} onClick={onNavigate}><Icon size={16} aria-hidden="true" />{label}</NavLink>
            ))}
            <a href="/claim" target="_blank" rel="noopener" className={`${itemBase} text-white/90 font-medium hover:bg-white/10`}>
              <ExternalLink size={16} aria-hidden="true" />{t.menu.openForm}
            </a>
          </div>
        </>
      )}
    </nav>
  );
}

function AccountMenu({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const initials = user.name.trim().split(/\s+/).map((p) => p.charAt(0)).join('').slice(0, 2).toUpperCase();
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label={t.menu.account} aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-gray-100 text-left">
        <span className="w-8 h-8 rounded-full bg-brand text-white text-xs font-bold flex items-center justify-center">{initials}</span>
        <span className="hidden sm:flex flex-col leading-tight">
          <span className="text-sm font-bold text-gray-900">{user.name}</span>
          <span className="text-[11px] text-gray-500">{t.roles[user.role]}</span>
        </span>
        <ChevronDown size={14} className="text-gray-500" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-52 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-30">
          <div className="sm:hidden px-3 py-2 border-b border-gray-100">
            <p className="text-sm font-bold text-gray-900">{user.name}</p>
            <p className="text-xs text-gray-500">{t.roles[user.role]}</p>
          </div>
          <button type="button" onClick={onSignOut} className="w-full flex items-center gap-2 px-3 min-h-[44px] text-sm text-gray-700 hover:bg-gray-50">
            <LogOut size={16} aria-hidden="true" />{t.menu.signOut}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout({ crumb }) {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  useEffect(() => { setDrawerOpen(false); }, [location.pathname]);

  return (
    <div className="min-h-screen flex bg-page text-gray-900">
      {/* Desktop: fixed sidebar. Smartphone: the same sidebar opens as a drawer from the menu button. */}
      <div className="hidden lg:block w-64 shrink-0 bg-brand"><div className="sticky top-0"><Sidebar user={user} /></div></div>
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="relative h-full overflow-y-auto bg-brand">
            <button type="button" aria-label={t.menu.close} onClick={() => setDrawerOpen(false)}
              className="absolute right-2 top-3 w-11 h-11 flex items-center justify-center text-white rounded-lg hover:bg-white/10">
              <X size={20} aria-hidden="true" />
            </button>
            <Sidebar user={user} onNavigate={() => setDrawerOpen(false)} />
          </div>
          <button type="button" aria-label={t.menu.close} className="flex-1 bg-black/40" onClick={() => setDrawerOpen(false)} />
        </div>
      )}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 box-border flex items-center gap-4 pl-4 pr-4 sm:pr-6 bg-white border-b border-gray-200 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <button type="button" aria-label={t.menu.toggle} onClick={() => setDrawerOpen(true)}
            className="lg:hidden w-11 h-11 rounded-lg text-gray-600 flex items-center justify-center hover:bg-gray-100 shrink-0">
            <Menu size={20} aria-hidden="true" />
          </button>
          {/* On phones the page title right below names the page, so the top bar keeps room for the language switch. */}
          <nav aria-label={t.menu.breadcrumb} className="mr-auto hidden sm:flex items-center gap-2 text-sm min-w-0">
            <span className="hidden sm:inline text-gray-500 whitespace-nowrap">{t.appName}</span>
            <span className="hidden sm:inline text-gray-400" aria-hidden="true">/</span>
            <span className="font-bold text-gray-900 truncate">{crumb}</span>
          </nav>
          <div className="ml-auto sm:ml-0"><LanguageToggle /></div>
          <AccountMenu user={user} onSignOut={logout} />
        </header>
        <main className="p-4 sm:p-6 flex flex-col gap-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
