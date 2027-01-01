import { createContext, useContext, useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { LEVEL, useToast } from './ui.jsx';

// Minutes to solve a question in. Times are kept in memory only, so a reload or logging out clears them.
const LIMIT = { EASY: 15, MEDIUM: 30, HARD: 45 };
const Context = createContext();
// Worked out from the clock, because browsers slow down timers in background tabs
const elapsed = w => w.base + (w.since ? Date.now() - w.since : 0);
const clock = ms => `${String(Math.floor(ms / 6e4)).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function useElapsed(w) {
  const [, tick] = useState(0), running = !!w?.since;
  useEffect(() => { if (!running) return; const t = setInterval(() => tick(n => n + 1), 500); return () => clearInterval(t); }, [running]);
  return w ? elapsed(w) : 0;
}

// Each question keeps its own time, but only one runs at once
export function StopwatchProvider({ children }) {
  const [{ all, current }, set] = useState({ all: {}, current: null });
  const toggle = q => set(s => {
    const paused = Object.fromEntries(Object.entries(s.all).map(([id, w]) => [id, { ...w, base: elapsed(w), since: null }])), w = s.all[q.id];
    return { current: q.id, all: { ...paused, [q.id]: { id: q.id, title: q.title, difficulty: q.difficulty, base: paused[q.id]?.base ?? 0, since: w?.since ? null : Date.now() } } };
  });
  const reset = id => set(s => { const { [id]: _, ...rest } = s.all; return { all: rest, current: null }; });
  return <Context value={{ all, toggle }}>{children}{all[current] && <Running key={current} w={all[current]} onToggle={() => toggle(all[current])} onReset={() => reset(current)} />}</Context>;
}

export function StopwatchButton({ q }) {
  const { all, toggle } = useContext(Context), w = all[q.id], ms = useElapsed(w), late = ms >= LIMIT[q.difficulty] * 6e4;
  const label = w?.since ? 'Pause stopwatch' : w ? 'Resume stopwatch' : `Start stopwatch, ${LIMIT[q.difficulty]} min`;
  return <button className={`btn-icon tip-left ${w ? `w-auto gap-1 px-2 text-sm tabular-nums pointer-coarse:w-auto ${late ? 'text-bad' : w.since ? 'text-accent' : ''}` : ''}`} data-tip={label} aria-label={`${label}: ${q.title}`} onClick={() => toggle(q)}>
    {w?.since ? <Pause size={16} /> : w ? <Play size={16} /> : <Timer size={17} />}{w && clock(ms)}</button>;
}

// Stays on screen while you move between pages
function Running({ w, onToggle, onReset }) {
  const toast = useToast(), ms = useElapsed(w), limit = LIMIT[w.difficulty] * 6e4, late = ms >= limit;
  useEffect(() => { const left = limit - elapsed(w); if (!w.since || left <= 0) return; const t = setTimeout(() => toast(`Time is up for ${w.title}`, true), left); return () => clearTimeout(t); }, [w.since]);
  return <section aria-label="Stopwatch" className={`fixed right-4 bottom-4 z-20 flex max-w-[calc(100vw-2rem)] animate-pop items-center gap-2 rounded-xl border bg-raised py-2 pr-2 pl-4 shadow-xl ${late ? 'border-bad' : 'border-line'}`}>
    <div className="min-w-0"><p className="max-w-48 truncate text-sm font-medium">{w.title}</p><p className="text-[13px] text-mute">{late ? 'Time is up' : w.since ? `${LEVEL[w.difficulty]}, ${clock(limit - Math.floor(ms / 1000) * 1000)} left` : 'Paused'}</p></div>
    <p role="timer" className={`text-xl font-semibold tabular-nums ${late ? 'text-bad' : ''}`}>{clock(ms)}<span className="text-sm font-normal text-mute"> / {clock(limit)}</span></p>
    <button className="btn-icon" aria-label={w.since ? 'Pause stopwatch' : 'Resume stopwatch'} onClick={onToggle}>{w.since ? <Pause size={17} /> : <Play size={17} />}</button>
    <button className="btn-icon tip-left" data-tip="Clear" aria-label="Clear stopwatch" onClick={onReset}><RotateCcw size={16} /></button></section>;
}
