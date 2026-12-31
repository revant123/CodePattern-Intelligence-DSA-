import { useEffect, useRef, useState } from 'react';
import { addDays, day, full, plural, Section } from './ui.jsx';

const SHADE = ['bg-raised', 'bg-good/30', 'bg-good/55', 'bg-good/80', 'bg-good'], shade = n => SHADE[n > 6 ? 4 : n > 3 ? 3 : n > 1 ? 2 : n];
const MOVE = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };

// One square per day for a year, weeks as columns. year: { from: a Monday, to: today, days: [{ date, n }] }
export function YearCalendar({ year }) {
  const count = new Map(year.days.map(d => [d.date, d.n])), days = [], scroller = useRef(), [picked, setPicked] = useState(year.to);
  for (let d = year.from; d <= year.to; d = addDays(d, 1)) days.push(d);
  useEffect(() => { scroller.current.scrollLeft = scroller.current.scrollWidth; }, []); // phones start at today
  let run = 0, best = 0;
  for (const d of days) { run = count.has(d) ? run + 1 : 0; best = Math.max(best, run); }
  const weeks = Math.ceil(days.length / 7), summary = `${plural(count.size, 'active day')}, longest streak ${plural(best, 'day')}`;
  // A month is named above the week that holds its first day
  const months = days.flatMap((d, i) => d.endsWith('-01') && Math.floor(i / 7) < weeks - 1 ? [[d, Math.floor(i / 7) + 1]] : []);
  const pick = e => { const d = e.target.dataset?.day; if (d) setPicked(d); };
  const key = e => { if (!MOVE[e.key]) return; e.preventDefault(); const d = addDays(picked, MOVE[e.key]); if (d >= year.from && d <= year.to) setPicked(d); };
  const grid = { gridTemplateColumns: `repeat(${weeks}, minmax(11px, 1fr))` };
  return <Section title="Year of practice" note={`The last 12 months: ${summary}`}>
    <div ref={scroller} className="overflow-x-auto p-1"><div className="min-w-[46rem]">
      <div aria-hidden className="mb-1 grid h-5 gap-[3px] text-[13px] leading-5 text-mute" style={grid}>{months.map(([d, col]) => <span key={d} className="whitespace-nowrap" style={{ gridColumn: `${col} / span 3`, gridRow: 1 }}>{day(d, { month: 'short' })}</span>)}</div>
      <div role="group" tabIndex={0} aria-label={`Practice calendar. ${summary}. Use the arrow keys to read each day.`} className="grid grid-flow-col grid-rows-7 gap-[3px] rounded-sm" style={grid} onPointerOver={pick} onClick={pick} onKeyDown={key}>
        {days.map(d => <span key={d} data-day={d} className={`aspect-square rounded-[3px] ${shade(count.get(d) ?? 0)} ${d === picked ? 'outline-2 outline-ink' : ''}`} />)}</div></div></div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm"><p aria-live="polite"><span className="font-medium">{full(picked)}</span><span className="text-mute">: {count.has(picked) ? `${plural(count.get(picked), 'question')} practised` : 'no practice'}</span></p>
      <p className="flex items-center gap-1 text-[13px] text-mute"><span className="mr-1">Less</span>{SHADE.map((s, i) => <span key={s} title={['None', '1 question', '2 to 3', '4 to 6', '7 or more'][i]} className={`size-3 rounded-[3px] ${s}`} />)}<span className="ml-1">More</span></p></div></Section>;
}
