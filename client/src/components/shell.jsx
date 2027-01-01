import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Building2, CalendarDays, ChartColumn, Gauge, History, LayoutDashboard, ListTodo, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Shapes, UserRound } from 'lucide-react';
import { useApi } from '../api.js';
import { Combobox, Dialog, LEVEL, plural, TitleSlot, useAction } from './ui.jsx';
import { Logo } from '../pages/landing.jsx';
import { Snow } from './snow.jsx';
import { OverlayProvider, useOverlay } from './overlay.jsx';
import { StopwatchProvider } from './stopwatch.jsx';

const NAV = [['/', 'Dashboard', LayoutDashboard], ['/todo', 'My To-Do List', ListTodo], ['/patterns', 'Pattern-wise Questions', Shapes], ['/companies', 'Company-wise Questions', Building2], ['/readiness', 'Company Readiness', Gauge],
  ['/planner', 'Weekly Revision Planner', CalendarDays], ['/history', 'Revision History', History], ['/analytics', 'Progress Analytics', ChartColumn], ['/profile', 'My Profile', UserRound]];
const Avatar = ({ name }) => <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/20 text-sm font-semibold text-accent">{name[0].toUpperCase()}</span>;

function Sidebar({ user, narrow, onToggle }) {
  const tip = l => narrow ? { 'data-tip': l, 'aria-label': l } : {};
  return <div className="flex h-full flex-col p-3">
    <div className={`mb-4 flex items-center ${narrow ? 'flex-col gap-2' : 'justify-between'}`}><Link to="/" aria-label="CodePattern Intelligence, dashboard" className="flex items-center gap-2.5 p-1.5 leading-tight font-semibold"><Logo />{!narrow && <span className="whitespace-nowrap">CodePattern<br /><span className="text-[13px] font-normal text-mute">Intelligence</span></span>}</Link>
      {onToggle && <button className="btn-icon tip-side" data-tip={narrow ? 'Expand sidebar' : undefined} aria-label={narrow ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!narrow} onClick={onToggle}>{narrow ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button>}</div>
    <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5">{NAV.map(([to, l, Icon]) => <NavLink key={to} to={to} end={to === '/'} {...tip(l)}
      className={({ isActive }) => `tip-side flex h-10 items-center gap-3 rounded-lg px-3 whitespace-nowrap transition-colors pointer-coarse:h-11 ${narrow ? 'justify-center' : ''} ${isActive ? 'bg-raised font-medium text-ink' : 'text-mute hover:bg-raised/60 hover:text-ink'}`}>
      {({ isActive }) => <><Icon size={18} className={`shrink-0 ${isActive ? 'text-accent' : ''}`} />{!narrow && <span className="text-sm">{l}</span>}</>}</NavLink>)}</nav>
    <Link to="/profile" {...tip(user.name)} className="tip-side flex items-center gap-3 rounded-lg border-t border-line p-2 pt-3 hover:text-accent"><Avatar name={user.name} />{!narrow && <span className="min-w-0 text-sm"><span className="block truncate font-medium">{user.name}</span><span className="block truncate text-mute">{user.email}</span></span>}</Link></div>;
}

function GlobalSearch() {
  const [text, setText] = useState(''), [q, setQ] = useState(''), o = useOverlay(), input = useRef(), go = useNavigate(), companies = useApi('/companies', { fixed: true });
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 180); return () => clearTimeout(t); }, [text]);
  useEffect(() => {
    const key = e => { if (((e.metaKey || e.ctrlKey) && e.key === 'k' && !document.querySelector('dialog[open]')) || (e.key === '/' && !e.target.closest('input,textarea,select,dialog'))) { e.preventDefault(); input.current.focus(); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, []);
  const path = q ? `/questions?q=${encodeURIComponent(q)}` : null, r = useApi(path), ready = r.path === path && q === text.trim();
  const has = s => s.toLowerCase().includes(text.trim().toLowerCase());
  const pages = [...NAV, ['/patterns/sql', 'SQL Questions'], ['/compare', 'Compare companies']].filter(n => has(n[1])).map(([to, l]) => ({ key: to, label: l, hint: 'Page', to }));
  const firms = (companies.data ?? []).filter(c => has(c.name)).slice(0, 3).map(c => ({ key: '/companies/' + c.slug, label: c.name, hint: `Company, ${c.questions}`, to: '/companies/' + c.slug }));
  return <Combobox inputRef={input} label="Search questions, companies and pages" placeholder={`Search or jump to (${/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl '}K)`} className="w-full sm:w-80" onText={setText} message={r.error ?? (ready ? 'Nothing matches that' : 'Searching')}
    items={[...firms, ...pages, ...((ready || q) && r.data ? r.data.items.slice(0, 8).map(x => ({ key: x.id, label: x.title, hint: `${LEVEL[x.difficulty]}, ${plural(x.company_count, 'company', 'companies')}` })) : [])]} onPick={i => i.to ? go(i.to) : o.question(i.key, i.label)} />;
}

function ProfileMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false), item = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-accent/20';
  return <div className="relative" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }} onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
    <button className="grid size-10 place-items-center rounded-full" aria-label="Account menu" aria-expanded={open} onClick={() => setOpen(!open)}><Avatar name={user.name} /></button>
    {open && <div tabIndex={-1} className="absolute top-full right-0 z-30 mt-1.5 w-56 animate-pop rounded-xl border border-line bg-raised p-1.5 shadow-xl"><p className="truncate px-2.5 py-1.5 text-sm text-mute">{user.email}</p>
      <Link to="/profile" className={item} onClick={() => setOpen(false)}><UserRound size={16} />My profile</Link><button className={item} onClick={onLogout}><LogOut size={16} />Log out</button></div>}</div>;
}

const stored = () => { try { return localStorage.getItem('sidebar') === 'narrow'; } catch { return false; } };
export function Shell({ user, onLogout }) {
  const [narrow, setNarrow] = useState(stored), [drawer, setDrawer] = useState(false), [slot, setSlot] = useState(null), { pathname } = useLocation(), act = useAction();
  useEffect(() => { setDrawer(false); scrollTo(0, 0); }, [pathname]);
  const toggle = () => { setNarrow(!narrow); try { localStorage.setItem('sidebar', narrow ? 'wide' : 'narrow'); } catch { /* the choice just is not remembered */ } };
  const logout = async () => { if (await act('POST', '/auth/logout')) onLogout(); };
  return <StopwatchProvider><OverlayProvider><TitleSlot value={slot}><div className="flex">
    <aside className={`sticky top-0 z-20 h-dvh shrink-0 border-r border-line bg-side transition-[width] duration-200 max-lg:hidden ${narrow ? 'w-[4.25rem]' : 'w-64'}`}><Sidebar user={user} narrow={narrow} onToggle={toggle} /></aside>
    {drawer && <Dialog side="left" title="Menu" onClose={() => setDrawer(false)}><Sidebar user={user} /></Dialog>}
    <div className="min-w-0 flex-1"><header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-bg px-4 py-2.5 sm:px-8">
      <button className="btn-icon -ml-2 lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}><Menu size={20} /></button>
      <div ref={setSlot} className="min-w-0 flex-1" /><div className="max-sm:order-last max-sm:w-full"><GlobalSearch /></div><Snow /><ProfileMenu user={user} onLogout={logout} /></header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8"><div key={pathname} className="animate-page"><Outlet /></div></main></div></div></TitleSlot></OverlayProvider></StopwatchProvider>;
}
