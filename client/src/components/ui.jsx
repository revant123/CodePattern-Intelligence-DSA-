import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Check, ChevronRight, CircleAlert, CircleCheck, Search, SignalHigh, SignalLow, SignalMedium, X } from 'lucide-react';
import { api } from '../api.js';
import { celebrate, origin } from './celebrate.js';

export const STATUS = { not_started: 'Not started', attempted: 'Attempted', solved: 'Solved', needs_revision: 'Needs revision', mastered: 'Mastered' };
export const LEVEL = { EASY: 'Easy', MEDIUM: 'Medium', HARD: 'Hard' };
export const PRIORITY = { high: 'High', medium: 'Medium', low: 'Low' };
export const OUTCOME = { independent: 'Solved independently', hints: 'Solved with hints', struggling: 'Still struggling' };
export const PERIOD = { thirty_days: 'Last 30 days', three_months: 'Last 3 months', six_months: 'Last 6 months', more_than_six_months: 'Over 6 months ago', all: 'All-time list only' };
export const SOURCE = { manual: 'Marked by you', leetcode: 'Verified by LeetCode sync', import: 'From your imported list' };
export const isDone = s => s === 'solved' || s === 'mastered';

export const day = (d, opts = { day: 'numeric', month: 'short' }) => new Date(d.length === 10 ? d + 'T00:00' : d).toLocaleDateString('en', opts);
export const full = d => d ? day(d, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not yet';
export const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
export const localToday = () => new Date().toLocaleDateString('en-CA');
// Rounded down, so 100% always means every question
export const share = (solved, total) => total ? Math.floor(100 * solved / total) : 0;
export const shareText = (solved, total) => solved && !share(solved, total) ? '<1%' : share(solved, total) + '%';
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// --- Page frame: the title is shown in the top bar
export const TitleSlot = createContext(null);
export function Page({ title, parent, note, action, children }) {
  const slot = useContext(TitleSlot);
  useEffect(() => { document.title = `${title} | CodePattern Intelligence`; }, [title]);
  return <>
    {slot && createPortal(<div className="flex min-w-0 items-center gap-1.5">
      {parent && <><Link to={parent[0]} className="hidden shrink-0 text-sm text-mute hover:text-ink sm:block">{parent[1]}</Link><ChevronRight size={14} className="hidden shrink-0 text-mute sm:block" /></>}
      <h1 className="truncate">{title}</h1></div>, slot)}
    {(note || action) && <header className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="max-w-2xl text-mute">{note}</p>{action}</header>}
    {children}
  </>;
}
export const Snapshot = () => <p className="mt-6 max-w-3xl text-[13px] text-mute">Company data is a snapshot from 1 June 2025, not live interview data. Frequency is a relative score out of 100, not a number of interviews.</p>;

// --- States
export const LoadingSkeleton = ({ rows = 5 }) => <div role="status" className="panel divide-y divide-line"><span className="sr-only">Loading</span>
  {Array.from({ length: rows }, (_, i) => <div key={i} className="flex h-14 animate-pulse items-center gap-4 px-4"><div className="h-3.5 w-2/5 rounded bg-raised" /><div className="ml-auto h-3.5 w-1/5 rounded bg-raised" /></div>)}</div>;
export function Load({ of: r, rows, children }) {
  if (r.error) return <div role="alert" className="panel p-6"><p>{r.error}</p><button className="btn mt-3" onClick={r.reload}>Try again</button></div>;
  return r.data ? children(r.data) : <LoadingSkeleton rows={rows} />;
}
export const EmptyState = ({ title, action, children }) => <div className="rounded-xl border border-dashed border-line px-6 py-10 text-center">
  <p className="font-medium">{title}</p>{children && <p className="mx-auto mt-1 max-w-md text-mute">{children}</p>}{action && <div className="mt-4">{action}</div>}</div>;

// --- Data display
export function ProgressBar({ label, value, total, detail, tone = 'bg-accent' }) {
  const pct = total ? Math.round(100 * value / total) : 0;
  return <div><div className="mb-1.5 flex justify-between gap-3 text-sm"><span>{label}</span><span className="text-mute tabular-nums">{detail ?? (total ? `${value} of ${total}` : 'None yet')}</span></div>
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-raised">
      <div className={`bar h-full rounded-full ${tone}`} style={{ '--w': pct + '%' }} /></div></div>;
}
export function StatCard({ icon: Icon, label, value, detail, tone = 'text-mute', to }) {
  const Box = to ? Link : 'div';
  return <Box to={to} className={`panel p-4 max-md:last:col-span-2 ${to ? 'transition-[border-color,background-color,translate] duration-200 hover:-translate-y-0.5 hover:border-accent/60 hover:bg-raised active:translate-y-0' : ''}`}>
  <div className="flex items-center justify-between gap-2 text-sm text-mute">{label}<Icon size={17} className={tone} aria-hidden /></div>
  <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>{detail && <p className="text-[13px] text-mute">{detail}</p>}</Box>;
}
// Column chart. items: [{ key, label, value, text, tip, to }], first is drawn at the left. Phones show the first or last six.
const TOPS = [1, 5, 10, 25, 50, 100, 200, 500, 1000, 2500, 5000];
export function BarChart({ label, items, unit = '', min = 1, keep = 'first' }) {
  const high = Math.max(min, ...items.map(i => i.value)), top = TOPS.find(t => t >= high) ?? high;
  const hide = keep === 'first' ? 'max-md:nth-[n+7]:hidden' : 'max-md:nth-last-[n+7]:hidden';
  return <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3"><div aria-hidden className="flex h-52 flex-col justify-between text-right text-[13px] leading-none text-mute tabular-nums"><span>{top}{unit}</span><span>0{unit}</span></div>
    <ol aria-label={label} className="flex h-52 items-end gap-1.5 border-b border-line bg-[linear-gradient(var(--color-line)_1px,transparent_1px)] bg-[length:100%_50%] sm:gap-3">{items.map((i, n) => { const Bar = i.to ? Link : 'span'; return <li key={i.key} className={`h-full min-w-0 flex-1 ${hide}`}>
      <Bar to={i.to} tabIndex={0} aria-label={i.tip} data-tip={i.tip} className={`group tip-wrap flex h-full items-end justify-center ${n >= (keep === 'first' ? 3 : 9) ? 'tip-left' : 'tip-right'}`}>
        <span className="relative block w-full max-w-12 origin-bottom animate-grow rounded-t bg-accent transition-[height,background-color] duration-500 group-hover:bg-ink" style={{ height: `${100 * i.value / top}%`, animationDelay: n * 35 + 'ms' }}><span className="absolute inset-x-0 bottom-full mb-1 text-center text-[13px] text-ink tabular-nums">{i.text}</span></span></Bar></li>; })}</ol>
    <ol aria-hidden className="col-start-2 mt-2 flex gap-1.5 text-center text-[13px] text-mute sm:gap-3">{items.map(i => <li key={i.key} className={`min-w-0 flex-1 truncate ${hide}`}>{i.label}</li>)}</ol></div>;
}
export const Section = ({ title, note, action, children }) => <section className="panel p-5"><div className="mb-4 flex items-start justify-between gap-3">
  <div><h2>{title}</h2>{note && <p className="text-sm text-mute">{note}</p>}</div>{action}</div>{children}</section>;

const LEVEL_TONE = { EASY: 'bg-good/10 text-good', MEDIUM: 'bg-warn/10 text-warn', HARD: 'bg-bad/10 text-bad' };
export const DifficultyBadge = ({ value }) => <span className={`badge ${LEVEL_TONE[value]}`}>{LEVEL[value]}</span>;
const SIGNAL = { high: SignalHigh, medium: SignalMedium, low: SignalLow };
export function PriorityBadge({ value }) {
  const Icon = SIGNAL[value];
  return <span className="inline-flex items-center gap-1 text-sm whitespace-nowrap"><Icon size={18} className="-mt-1 text-mute" aria-hidden />{PRIORITY[value]}</span>;
}
const STATUS_TONE = { not_started: 'bg-mute', attempted: 'bg-warn', solved: 'bg-good', needs_revision: 'bg-bad', mastered: 'bg-accent' };
// Shows the new status at once and puts the old one back if saving fails
export function StatusSelector({ id, title, value }) {
  const act = useAction(), [shown, setShown] = useState(value);
  useEffect(() => setShown(value), [value]);
  const change = async s => { setShown(s); if (!await act('PUT', `/questions/${id}/status`, { status: s }, `Marked ${STATUS[s].toLowerCase()}`)) setShown(value); };
  return <span className="relative inline-flex items-center"><span aria-hidden className={`pointer-events-none absolute left-2.5 size-2 rounded-full transition-colors ${STATUS_TONE[shown]}`} />
    <select aria-label={`Status of ${title}`} value={shown} onChange={e => change(e.target.value)}
      className="h-9 rounded-lg border border-transparent bg-raised pr-1 pl-6 text-sm transition-colors hover:border-line pointer-coarse:h-11">
      {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></span>;
}
export const Checkbox = ({ checked, label, onChange }) => <button role="checkbox" aria-checked={checked} aria-label={label} onClick={onChange} className="group grid size-9 shrink-0 place-items-center pointer-coarse:size-11">
  <span className={`grid size-5 place-items-center rounded-full border-2 transition-colors ${checked ? 'border-good bg-good' : 'border-mute/60 group-hover:border-good'}`}>
    <Check size={13} strokeWidth={3.5} aria-hidden className={`text-bg transition-transform duration-200 ${checked ? 'scale-100' : 'scale-0'}`} /></span></button>;

// --- Inputs
export const Label = ({ text, children }) => <label className="block"><span className="mb-1.5 block text-sm text-mute">{text}</span>{children}</label>;
export const SearchBar = ({ label, className = '', ...p }) => <div className={`relative ${className}`}><Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute" />
  <input type="search" aria-label={label} placeholder={label} className="field pl-9" {...p} /></div>;
export const FilterDropdown = ({ label, any, value, options, onChange }) => <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}
  className={`field w-auto max-w-full ${any && value ? 'border-accent bg-accent/10' : ''}`}>{any && <option value="">{any}</option>}
  {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>;

// Searchable dropdown. items: [{ key, label, hint }]. With onText the caller does the searching.
export function Combobox({ label, items, value = '', placeholder = label, onPick, onText, message = 'No matches', className = '', inputRef }) {
  const [open, setOpen] = useState(false), [text, setText] = useState(''), [active, setActive] = useState(0), id = useId(), list = useRef();
  const found = onText ? items : items.filter(i => i.label.toLowerCase().includes(text.trim().toLowerCase()));
  const type = t => { setText(t); setActive(0); onText?.(t); };
  const show = () => { if (!open) { type(''); setOpen(true); } };
  const choose = i => { setOpen(false); type(''); onPick(i); };
  useEffect(() => { if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' }); }, [active, open]);
  const visible = open && (!onText || text.trim());
  const key = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); setActive(a => Math.max(0, Math.min(found.length - 1, a + (e.key === 'ArrowDown' ? 1 : -1)))); }
    else if (e.key === 'Enter' && open && found[active]) { e.preventDefault(); choose(found[active]); }
    else if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false); }
  };
  return <div className={`relative ${className}`}><Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-mute" />
    <input ref={inputRef} role="combobox" aria-label={label} aria-expanded={!!visible} aria-controls={id} aria-activedescendant={visible && found[active] ? `${id}-${active}` : undefined} autoComplete="off"
      className={`field pl-9 ${value && !open ? 'border-accent bg-accent/10' : ''}`} placeholder={open && value ? value : placeholder} value={open ? text : value}
      onFocus={show} onClick={show} onBlur={() => setOpen(false)} onChange={e => { setOpen(true); type(e.target.value); }} onKeyDown={key} />
    {visible && <ul ref={list} id={id} role="listbox" aria-label={label} onMouseDown={e => e.preventDefault()} className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-80 animate-pop overflow-y-auto rounded-xl border border-line bg-raised p-1.5 shadow-xl">
      {found.map((i, n) => <li key={i.key} id={`${id}-${n}`} role="option" aria-selected={n === active} onMouseMove={() => setActive(n)} onClick={() => choose(i)}
        className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm ${n === active ? 'bg-accent/20' : ''}`}><span className="min-w-0 truncate">{i.label}</span><span className="shrink-0 text-mute tabular-nums">{i.hint}</span></li>)}
      {!found.length && <li className="px-2.5 py-2 text-sm text-mute">{message}</li>}</ul>}</div>;
}

// --- Toasts sit in the browser's top layer so they show above open dialogs
const ToastContext = createContext();
export const useToast = () => useContext(ToastContext);
export function useAction() { // runs a change, reports the result, returns whether it worked
  const toast = useToast();
  return async (method, path, body, done) => {
    const from = origin();
    try {
      const r = await api(method, path, body), finished = r.finished?.length > 0;
      if (r.solved) celebrate(from, finished);
      if (finished) toast(`Pattern finished: ${r.finished.join(', ')}`); else if (done) toast(done);
      return true;
    }
    catch (e) { toast(e.message, true); return false; }
  };
}
export function ToastProvider({ children }) {
  const [t, set] = useState(null), box = useRef(), timer = useRef();
  const show = useRef((text, bad) => {
    clearTimeout(timer.current); set({ text, bad });
    box.current.hidePopover(); box.current.showPopover();
    timer.current = setTimeout(() => box.current.hidePopover(), bad ? 7000 : 3000);
  }).current;
  return <ToastContext value={show}>{children}
    <div ref={box} popover="manual" role="status" className="fixed inset-x-0 top-auto bottom-6 mx-auto w-fit max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-raised px-4 py-3 text-sm text-ink shadow-xl open:flex open:animate-pop open:items-center open:gap-2.5">
      {t?.bad ? <CircleAlert size={18} className="shrink-0 text-bad" /> : <CircleCheck size={18} className="shrink-0 text-good" />}{t?.text}</div></ToastContext>;
}

// --- Dialogs. side: "left" and "right" are full-height drawers.
const SHAPE = {
  center: 'm-auto w-[min(28rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] rounded-xl border p-5 animate-pop',
  right: 'mr-0 ml-auto h-dvh max-h-none w-full max-w-xl border-l p-6 animate-right', left: 'ml-0 mr-auto h-dvh max-h-none w-72 border-r p-0 animate-left',
};
export function Dialog({ title, side = 'center', onClose, children }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-label={title} className={`overflow-y-auto border-line bg-panel text-ink ${SHAPE[side]}`}
    onCancel={e => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }} onClick={e => { if (e.target === ref.current) onClose(); }}>
    {side !== 'left' && <div className="mb-4 flex items-start justify-between gap-3"><h2 className={side === 'right' ? 'text-xl' : ''}>{title}</h2><button className="btn-icon -mt-1.5 -mr-1.5" onClick={onClose} aria-label="Close"><X size={18} /></button></div>}
    {children}</dialog>;
}
export function ConfirmationDialog({ title, text, button, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return <Dialog title={title} onClose={onClose}><p className="text-mute">{text}</p><div className="mt-5 flex justify-end gap-2"><button className="btn" onClick={onClose}>Keep it</button>
    <button className="btn border-bad text-bad" disabled={busy} onClick={async () => { setBusy(true); await onConfirm(); onClose(); }}>{button}</button></div></Dialog>;
}
