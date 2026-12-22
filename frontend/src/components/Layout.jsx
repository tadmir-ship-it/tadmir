import {
  ArrowUpRight, Check, ChevronDown, Copy, FileText, Globe, Headset, History, LayoutGrid, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Plus,
  Search, Sparkles, Users, X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { homePath, useAuth } from '../auth.jsx';
import t from '../i18n/index.js';
import LanguageToggle from './LanguageToggle.jsx';

const NAV_KEY = 'claimcrm.nav';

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

// Sidebar in the artifact style: white panel, primary button on top, section labels and rounded items with an
// icon tile; the current page is tinted with a left accent bar. Managers also get a card to copy the customer
// form link for the company website. `rail` is the collapsed 64px version (icons only).
const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

function FormLinkCard() {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/claim`;
  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      // Clipboard API blocked (e.g. page not focused): fall back to a temporary selected text box.
      const box = document.createElement('textarea');
      box.value = url;
      box.setAttribute('readonly', '');
      box.style.position = 'fixed';
      box.style.opacity = '0';
      document.body.appendChild(box);
      box.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      box.remove();
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }
  return (
    <div className="mx-3 mt-5 rounded-2xl border border-[#D6E0FA] bg-[linear-gradient(150deg,#EEF3FE_0%,#FFFFFF_70%)] p-3.5">
      <div className="flex items-center gap-2.5">
        <span className="w-8 h-8 shrink-0 rounded-lg bg-brand text-white flex items-center justify-center"><Globe size={16} aria-hidden="true" /></span>
        <p className="m-0 text-[13px] font-bold text-ink leading-tight">{t.menu.formCardTitle}</p>
      </div>
      <p className="mt-2 mb-2.5 text-xs leading-[1.6] text-ink-2">{t.menu.formCardText}</p>
      <p className="m-0 mb-2.5 truncate rounded-lg bg-white border border-line px-2.5 py-1.5 text-[11.5px] text-ink-3 font-mono" title={url}>{url.replace(/^https?:\/\//, '')}</p>
      <button type="button" onClick={copy}
        className={`w-full h-9 rounded-lg border-0 text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${copied ? 'bg-[#E6F4EA] text-[#137333]' : 'bg-brand-soft text-brand-dark hover:bg-[#DCE6FB]'} ${focusRing}`}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        <span role="status">{copied ? t.menu.copied : t.menu.copyLink}</span>
      </button>
    </div>
  );
}

function Sidebar({ user, rail = false, onNavigate, onToggleRail }) {
  const { claims, managerItems, manager } = menuFor(user);
  const shape = rail ? 'justify-center w-11 h-11 mx-auto rounded-xl' : 'gap-3 mx-3 pl-2 pr-3 min-h-[46px] rounded-xl';
  const item = ({ isActive }) => `group relative flex items-center box-border text-sm no-underline ${shape} ${focusRing} ${isActive
    ? 'bg-brand-soft text-brand-dark font-bold'
    : 'text-ink-3 font-medium hover:bg-[#F3F6FC] hover:text-ink'}`;
  const tile = (active) => `w-8 h-8 shrink-0 rounded-lg flex items-center justify-center ${active
    ? 'bg-brand text-white shadow-[0_2px_6px_rgba(10,62,204,0.35)]'
    : 'bg-[#F1F4F9] text-ink-2 group-hover:bg-brand-soft group-hover:text-brand'}`;
  const bar = <span aria-hidden="true" className={`absolute top-2 bottom-2 w-[3px] rounded-full bg-brand ${rail ? '-left-[10px]' : '-left-3'}`} />;
  const section = (label) => (rail ? <div className="my-2 mx-4 h-px bg-line" /> : (
    <div className="flex items-center gap-2 pt-4 pb-2 px-5">
      <p className="m-0 text-[11px] font-bold tracking-[0.08em] text-[#80868B] uppercase">{label}</p>
      <span className="flex-1 h-px bg-line-soft" />
    </div>
  ));
  const link = ({ to, label, icon: Icon }) => (
    <NavLink key={to} to={to} className={item} onClick={onNavigate} title={rail ? label : undefined} aria-label={rail ? label : undefined}>
      {({ isActive }) => (
        <>
          {isActive && bar}
          <span className={tile(isActive)}><Icon size={17} aria-hidden="true" /></span>
          {!rail && <span className="flex-1 min-w-0 truncate">{label}</span>}
        </>
      )}
    </NavLink>
  );
  return (
    <nav aria-label={t.menu.main} className="h-full box-border bg-white flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto pb-4 flex flex-col gap-1">
        <div className={rail ? 'pt-3 pb-1 flex justify-center' : 'px-4 pt-4 pb-1'}>
          <a href="/claim" target="_blank" rel="noopener" title={rail ? t.menu.openForm : undefined} aria-label={rail ? t.menu.openForm : undefined}
            className={`flex items-center justify-center gap-2 rounded-xl bg-[linear-gradient(135deg,#0A3ECC,#3949C8)] text-white text-sm font-bold no-underline shadow-[0_2px_4px_rgba(10,62,204,0.25),0_8px_18px_rgba(10,62,204,0.22)] hover:brightness-110 ${focusRing} ${rail ? 'w-11 h-11' : 'w-full h-11'}`}>
            <Plus size={18} aria-hidden="true" />{!rail && t.menu.newClaim}
          </a>
        </div>
        {section(t.menu.claimsSection)}
        {claims.map(link)}
        {manager && (
          <>
            {section(t.menu.managerSection)}
            {managerItems.map(link)}
            <a href="/claim" target="_blank" rel="noopener" onClick={onNavigate} title={rail ? t.menu.openForm : undefined}
              aria-label={rail ? t.menu.openForm : undefined} className={item({ isActive: false })}>
              <span className={tile(false)}><ArrowUpRight size={17} aria-hidden="true" /></span>
              {!rail && <span className="flex-1 min-w-0 truncate">{t.menu.openForm}</span>}
            </a>
            {!rail && <FormLinkCard />}
          </>
        )}
      </div>
      {onToggleRail && (
        <div className={`shrink-0 border-t border-line ${rail ? 'py-2' : 'p-3'}`}>
          <button type="button" onClick={onToggleRail} aria-expanded={!rail} aria-label={rail ? t.menu.expand : t.menu.collapse}
            title={rail ? t.menu.expand : undefined}
            className={`group flex items-center border-0 bg-transparent text-[13px] font-medium text-ink-2 cursor-pointer rounded-xl hover:bg-[#F3F6FC] hover:text-ink ${focusRing} ${rail ? 'justify-center w-11 h-11 mx-auto' : 'w-full gap-3 pl-2 pr-3 min-h-[44px]'}`}>
            <span className={tile(false)}>{rail ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}</span>
            {!rail && t.menu.collapse}
          </button>
        </div>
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
        className="flex items-center gap-2 h-11 rounded-full pl-1 pr-2 sm:pr-3 border-0 bg-transparent text-white text-left cursor-pointer hover:bg-white/15">
        <span className="w-9 h-9 rounded-full bg-white text-brand text-xs font-bold flex items-center justify-center">{initials}</span>
        <span className="hidden md:flex flex-col leading-tight">
          <span className="text-sm font-bold">{user.name}</span>
          <span className="text-[11px] text-white/80">{t.roles[user.role]}</span>
        </span>
        <ChevronDown size={14} className="hidden sm:block text-white/80" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-56 bg-white border border-line rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.18)] p-1.5 z-40">
          <div className="px-3 py-2 border-b border-line-soft">
            <p className="m-0 text-sm font-bold text-ink">{user.name}</p>
            <p className="m-0 text-xs text-ink-2">{t.roles[user.role]}</p>
          </div>
          <button type="button" onClick={onSignOut}
            className="w-full flex items-center gap-2 px-3 min-h-[44px] rounded-xl border-0 bg-transparent text-sm text-ink-3 cursor-pointer hover:bg-[#F1F4F9]">
            <LogOut size={16} aria-hidden="true" />{t.menu.signOut}
          </button>
        </div>
      )}
    </div>
  );
}

// Claim search in the header: managers go to the claim list with the words filled in, staff to My claims.
function HeaderSearch({ user }) {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  function submit(event) {
    event.preventDefault();
    const query = new URLSearchParams(q.trim() ? { q: q.trim() } : {});
    navigate(`${user.role === 'manager' ? '/claims' : '/my-claims'}${q.trim() ? `?${query}` : ''}`);
  }
  return (
    <form role="search" onSubmit={submit}
      className="order-last basis-full lg:order-none lg:basis-auto lg:flex-[1_1_300px] lg:max-w-[640px] flex items-center gap-2.5 h-11 rounded-full bg-white pl-4 pr-1.5 box-border">
      <Search size={18} aria-hidden="true" className="shrink-0 text-ink-2" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t.menu.search} placeholder={t.menu.searchPlaceholder}
        className="flex-1 min-w-0 h-full border-0 bg-transparent text-sm text-ink placeholder:text-gray-400 focus:outline-none" />
      <span className="hidden sm:inline shrink-0 rounded-full bg-[#EEF0FD] text-[#3949C8] text-[11px] font-bold px-2.5 py-0.5">AI</span>
    </form>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [rail, setRail] = useState(() => localStorage.getItem(NAV_KEY) === 'rail');
  const location = useLocation();
  useEffect(() => { setDrawerOpen(false); }, [location.pathname, location.search]);
  const toggleRail = () => setRail((r) => { localStorage.setItem(NAV_KEY, r ? 'full' : 'rail'); return !r; });

  return (
    <div className="min-h-screen flex flex-col bg-page text-ink">
      <header className="lg:sticky lg:top-0 z-20 bg-brand text-white">
        <div className="min-h-[64px] box-border px-3 sm:px-5 py-2 flex flex-wrap items-center gap-x-2 sm:gap-x-4 gap-y-2">
          <button type="button" aria-label={t.menu.toggle} onClick={() => setDrawerOpen(true)}
            className="lg:hidden w-11 h-11 rounded-full border-0 bg-transparent text-white flex items-center justify-center cursor-pointer hover:bg-white/15 shrink-0">
            <Menu size={22} aria-hidden="true" />
          </button>
          <Link to={homePath(user)} className={`flex items-center gap-2.5 no-underline text-white shrink-0 ${rail ? '' : 'lg:min-w-[228px]'}`}>
            <span className="shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white text-brand flex items-center justify-center shadow-[0_4px_12px_rgba(8,40,100,0.22)]">
              <Headset size={22} aria-hidden="true" />
            </span>
            <span className="text-base sm:text-[19px] font-bold tracking-[0.02em] whitespace-nowrap">{t.appName}</span>
          </Link>
          <HeaderSearch user={user} />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button type="button" aria-disabled="true" title={t.menu.comingSoon} aria-label={`${t.menu.ai} (${t.menu.comingSoon})`}
              className="hidden sm:flex items-center gap-2 h-10 pl-3 pr-4 rounded-full border-0 bg-white text-[#3949C8] text-[13.5px] font-bold cursor-default whitespace-nowrap">
              <Sparkles size={16} aria-hidden="true" /><span className="hidden xl:inline">{t.menu.ai}</span>
            </button>
            <LanguageToggle onBrand />
            <AccountMenu user={user} onSignOut={logout} />
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Desktop: white sidebar under the header (or a 64px icon rail). Phones: the same sidebar as a drawer. */}
        <div className={`hidden lg:block shrink-0 border-r border-line bg-white ${rail ? 'w-16' : 'w-[248px]'}`}>
          <div className="sticky top-16 h-[calc(100vh-64px)]">
            <Sidebar user={user} rail={rail} onToggleRail={toggleRail} />
          </div>
        </div>
        {drawerOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div className="relative h-full w-[min(300px,86vw)] bg-white shadow-[8px_0_24px_rgba(32,33,36,0.22)] flex flex-col">
              <div className="h-14 shrink-0 flex items-center justify-end px-2 border-b border-line">
                <button type="button" aria-label={t.menu.close} onClick={() => setDrawerOpen(false)}
                  className="w-11 h-11 rounded-full border-0 bg-transparent text-ink-2 flex items-center justify-center cursor-pointer hover:bg-[#F1F4F9]">
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 min-h-0"><Sidebar user={user} onNavigate={() => setDrawerOpen(false)} /></div>
            </div>
            <button type="button" aria-label={t.menu.close} className="flex-1 border-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          </div>
        )}
        <main className="flex-1 min-w-0 box-border px-4 pt-4 pb-10 sm:px-7 sm:pt-6 sm:pb-12">
          <div className="w-full flex flex-col gap-5">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
