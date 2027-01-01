import { useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { addDays, Checkbox, day, Dialog, DifficultyBadge, full, Label, localToday, OUTCOME, PRIORITY, StatusSelector, useAction } from './ui.jsx';
import { useOverlay } from './overlay.jsx';
import { StopwatchButton } from './stopwatch.jsx';

export function RevisionDialog({ q, onClose }) {
  const act = useAction(), today = localToday(), open = q.revision;
  const [f, set] = useState({ date: open && open.date > today ? open.date : today, priority: open?.priority ?? 'medium', notes: open?.notes ?? '' }), [busy, setBusy] = useState(false);
  const save = async e => { e.preventDefault(); setBusy(true); await act('PUT', `/questions/${q.id}/revision`, f, `Revision set for ${day(f.date)}`) ? onClose() : setBusy(false); };
  return <Dialog title={`${open ? 'Reschedule' : 'Schedule revision'}: ${q.title}`} onClose={onClose}><form onSubmit={save} className="space-y-4">
    <Label text="Date"><input className="field" type="date" required min={today} value={f.date} onChange={e => set({ ...f, date: e.target.value })} /></Label>
    <div className="flex flex-wrap gap-1.5">{[['Today', 0], ['Tomorrow', 1], ['In 3 days', 3], ['In a week', 7]].map(([l, n]) =>
      <button key={n} type="button" aria-pressed={f.date === addDays(today, n)} className={`tab ${f.date === addDays(today, n) ? 'tab-on' : ''}`} onClick={() => set({ ...f, date: addDays(today, n) })}>{l}</button>)}</div>
    <Label text="Priority"><select className="field" value={f.priority} onChange={e => set({ ...f, priority: e.target.value })}>{Object.entries(PRIORITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Label>
    <Label text="Notes for this revision"><textarea className="field" rows={3} maxLength={2000} value={f.notes} onChange={e => set({ ...f, notes: e.target.value })} /></Label>
    <button className="btn btn-main w-full" disabled={busy}>Save revision</button></form></Dialog>;
}

export function CompleteDialog({ r, onClose }) {
  const act = useAction(), today = localToday();
  const [outcome, setOutcome] = useState('independent'), [notes, setNotes] = useState(''), [next, setNext] = useState(addDays(today, 3)), [busy, setBusy] = useState(false);
  const again = outcome === 'struggling';
  const save = async e => { e.preventDefault(); setBusy(true); await act('POST', `/revisions/${r.id}/complete`, { outcome, notes, next_date: again && next ? next : null }, again && next ? `Saved. Next revision ${day(next)}` : 'Revision completed') ? onClose() : setBusy(false); };
  return <Dialog title={`Complete revision: ${r.title}`} onClose={onClose}><form onSubmit={save} className="space-y-4">
    {r.notes && <p className="rounded-lg bg-bg p-3 whitespace-pre-wrap text-mute">{r.notes}</p>}
    <fieldset className="space-y-2"><legend className="mb-1.5 text-sm text-mute">How did it go?</legend>{Object.entries(OUTCOME).map(([k, v]) =>
      <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors ${outcome === k ? 'border-accent bg-accent/10' : 'border-line hover:bg-raised'}`}>
        <input type="radio" name="outcome" className="accent-accent" checked={outcome === k} onChange={() => setOutcome(k)} />{v}</label>)}</fieldset>
    {again && <Label text="Revise again on (clear to skip)"><input className="field" type="date" min={today} value={next} onChange={e => setNext(e.target.value)} /></Label>}
    <Label text="What did you learn?"><textarea className="field" rows={3} maxLength={2000} value={notes} onChange={e => setNotes(e.target.value)} /></Label>
    <button className="btn btn-main w-full" disabled={busy}>Save outcome</button></form></Dialog>;
}

// One scheduled revision. The circle completes it; the title opens the question.
export function RevisionCard({ r, today }) {
  const o = useOverlay(), late = r.date < today;
  return <li className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2.5 pr-3 pl-2 transition-colors hover:bg-raised/50">
    <Checkbox checked={false} label={`Complete revision of ${r.title}`} onChange={() => o.complete(r)} />
    <div className="min-w-0 flex-1 basis-52"><div className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><button className="text-left font-medium hover:text-accent" onClick={() => o.question(r.question_id, r.title)}>{r.title}</button><DifficultyBadge value={r.difficulty} /></div>
      <p className="text-sm text-mute"><span className={late ? 'text-warn' : ''}>{late ? `Overdue since ${day(r.date)}` : r.date === today ? 'Today' : day(r.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>, {PRIORITY[r.priority].toLowerCase()} priority</p>
      {r.notes && <p className="mt-0.5 line-clamp-2 text-sm whitespace-pre-wrap">{r.notes}</p>}</div>
    <div className="flex items-center gap-1 max-sm:pl-11"><StopwatchButton q={{ id: r.question_id, title: r.title, difficulty: r.difficulty }} /><StatusSelector id={r.question_id} title={r.title} value={r.status} />
      <button className="btn-icon tip-left" data-tip="Reschedule" aria-label={`Reschedule ${r.title}`} onClick={() => o.revise({ id: r.question_id, title: r.title, revision: r })}><CalendarDays size={17} /></button>
      <button className="btn-icon tip-left" data-tip="Cancel revision" aria-label={`Cancel revision of ${r.title}`} onClick={() => o.cancelRevision(r)}><X size={17} /></button></div></li>;
}
export const RevisionList = ({ items, today }) => <ul className="panel divide-y divide-line">{items.map(r => <RevisionCard key={r.id} r={r} today={today} />)}</ul>;

export function RevisionCalendar({ data }) {
  const [start, setStart] = useState(data.week), [drag, setDrag] = useState(null), [over, setOver] = useState(null), act = useAction(), o = useOverlay(), days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const can = d => drag && d >= data.today && d !== drag.date;
  const drop = d => { const r = drag; setDrag(null); setOver(null); act('PUT', `/questions/${r.question_id}/revision`, { date: d, priority: r.priority, notes: r.notes }, `Moved to ${day(d, { weekday: 'long', day: 'numeric', month: 'short' })}`); };
  return <section aria-label="Weekly calendar" className="panel mb-6">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-3 pl-4"><h2>{day(start)} to {full(days[6])}</h2><div className="flex items-center gap-1">
      {start !== data.week && <button className="btn" onClick={() => setStart(data.week)}>This week</button>}
      <button className="btn-icon" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><ChevronLeft size={18} /></button><button className="btn-icon" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><ChevronRight size={18} /></button></div></div>
    <ol className="grid divide-line max-lg:divide-y lg:grid-cols-7 lg:divide-x">{days.map(d => <li key={d} onDragOver={e => { if (can(d)) { e.preventDefault(); setOver(d); } }} onDragLeave={() => setOver(null)} onDrop={e => { e.preventDefault(); if (can(d)) drop(d); }}
      className={`min-w-0 p-2 transition-colors max-lg:flex max-lg:gap-3 lg:min-h-40 ${over === d ? 'bg-accent/20' : d === data.today ? 'bg-accent/5' : ''} ${drag && d < data.today ? 'opacity-40' : ''}`}>
      <p className={`mb-2 px-1 text-sm max-lg:w-16 max-lg:shrink-0 ${d === data.today ? 'font-semibold text-accent' : 'text-mute'}`}>{day(d, { weekday: 'short' })} {day(d, { day: 'numeric' })}</p>
      <div className="min-w-0 flex-1 space-y-1.5">
        {data.pending.filter(x => x.date === d).map(x => <button key={x.id} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', x.title); e.dataTransfer.effectAllowed = 'move'; setDrag(x); }} onDragEnd={() => { setDrag(null); setOver(null); }} onClick={() => o.question(x.question_id, x.title)}
          className={`block w-full cursor-grab active:cursor-grabbing rounded-lg border bg-raised px-2 py-1.5 text-left text-sm leading-snug transition-colors hover:border-accent ${d < data.today ? 'border-warn/60' : 'border-line'}`}>{x.title}</button>)}
        {data.completed.filter(x => x.date === d).map(x => <button key={x.id} onClick={() => o.question(x.question_id, x.title)} className="flex w-full gap-1.5 px-2 py-1 text-left text-sm leading-snug text-mute hover:text-ink"><Check size={15} className="mt-0.5 shrink-0 text-good" aria-label="Completed" />{x.title}</button>)}</div></li>)}</ol>
    <p className="border-t border-line px-4 py-2 text-sm text-mute max-lg:hidden">Drag a question to another day, or select it to reschedule.</p></section>;
}
