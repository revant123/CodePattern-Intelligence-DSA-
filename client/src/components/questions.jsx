import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CalendarCheck, CalendarPlus, Check, ChevronDown, ExternalLink, ListPlus, ListX, Plus, Shuffle } from 'lucide-react';
import { useApi } from '../api.js';
import { Checkbox, day, Dialog, DifficultyBadge, EmptyState, FilterDropdown, full, isDone, LEVEL, Load, PERIOD, plural, PRIORITY, PriorityBadge, SearchBar, Snapshot, STATUS, StatusSelector, SOURCE, useAction } from './ui.jsx';
import { useOverlay } from './overlay.jsx';
import { StopwatchButton } from './stopwatch.jsx';

const STATUS_FILTER = { open: 'Unsolved', done: 'Solved or mastered', ...STATUS };
const SORT = { companies: 'Most companies', priority: 'Highest priority', frequency: 'Highest frequency', improve: 'Best for coverage', added: 'Recently added', title: 'A to Z', easiest: 'Easiest first', hardest: 'Hardest first' };

export function CompanyList({ id }) {
  const r = useApi(`/questions/${id}/companies`, { fixed: true }), [all, setAll] = useState(false);
  return <Load of={r} rows={3}>{list => <><ul className="divide-y divide-line">{(all ? list : list.slice(0, 6)).map(c => <li key={c.slug} className="flex items-baseline justify-between gap-3 py-2">
    <Link className="min-w-0 truncate font-medium hover:text-accent" to={`/companies/${c.slug}`}>{c.name}</Link>
    <span className="shrink-0 text-sm text-mute tabular-nums">{PERIOD[c.period]}<span className="ml-3 inline-block w-16 text-right text-ink">{c.in_all ? c.frequency : 'No score'}</span></span></li>)}</ul>
    {list.length > 6 && <button className="btn mt-3 w-full" aria-expanded={all} onClick={() => setAll(!all)}><ChevronDown size={16} className={`transition-transform ${all ? 'rotate-180' : ''}`} />{all ? 'Show fewer' : `Show all ${list.length} companies`}</button>}
    {list.some(c => !c.in_all) && <p className="mt-2 text-sm text-mute">Companies marked "No score" have it only in a recent list, not their all-time list, so they are not in the count.</p>}</>}</Load>;
}

// Saves when you leave the box or close the panel
function Notes({ q }) {
  const act = useAction(), [note, setNote] = useState(q.note ?? ''), now = useRef(note), saved = useRef(note);
  const save = async () => { const n = now.current.trim(); if (n === saved.current.trim()) return; const old = saved.current; saved.current = n; if (!await act('PUT', `/questions/${q.id}/note`, { note: n }, 'Note saved')) saved.current = old; };
  useEffect(() => () => { save(); }, []);
  return <textarea className="field" rows={4} maxLength={5000} aria-label="Your notes" placeholder="Approach, edge cases, mistakes to avoid. Saved automatically." value={note} onBlur={save} onChange={e => { now.current = e.target.value; setNote(e.target.value); }} />;
}

export function QuestionDetailPanel({ id, title, onClose }) {
  const r = useApi(`/questions?id=${id}`), o = useOverlay(), act = useAction();
  return <Dialog side="right" title={title} onClose={onClose}><Load of={r}>{({ items: [q] }) => <>
    <div className="flex flex-wrap items-center gap-3"><DifficultyBadge value={q.difficulty} /><PriorityBadge value={q.priority} /><span className="text-sm text-mute">{Math.round(q.acceptance_rate)}% acceptance</span><StopwatchButton q={q} /></div>
    <div className="mt-5 flex flex-wrap gap-2"><a className="btn btn-main" href={q.leetcode_url} target="_blank" rel="noreferrer">Open on LeetCode<ExternalLink size={15} /></a>
      {q.in_list ? <button className="btn" onClick={() => o.removeFromList(q)}><ListX size={16} />Remove from to-do</button>
        : <button className="btn" onClick={() => act('PUT', `/questions/${q.id}/list`, undefined, 'Added to your to-do list')}><ListPlus size={16} />Add to to-do</button>}
      {!q.revision && <button className="btn" onClick={() => o.revise(q)}><CalendarPlus size={16} />Add to revision</button>}
      <StatusSelector id={q.id} title={q.title} value={q.status} /></div>
    {isDone(q.status) && <p className="mt-2 text-sm text-mute">{SOURCE[q.source]}</p>}
    {q.revision && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-raised p-3"><p>Revision on {full(q.revision.date)}</p>
      <div className="flex flex-wrap gap-2"><button className="btn" onClick={() => o.complete({ ...q.revision, title: q.title })}>Complete</button><button className="btn" onClick={() => o.revise(q)}>Reschedule</button><button className="btn" onClick={() => o.cancelRevision({ id: q.revision.id, title: q.title })}>Cancel</button></div></div>}
    <section className="mt-6 border-t border-line pt-5"><h3 className="mb-2 font-semibold">Your notes</h3><Notes q={q} /></section>
    <section className="mt-6 border-t border-line pt-5"><h3 className="mb-2 font-semibold">{q.category === 'SQL' ? 'SQL patterns' : 'Patterns'}</h3>
      <div className="flex flex-wrap gap-1.5">{(q.topics ?? []).map(t => <Link key={t} to={`/patterns${q.category === 'SQL' ? '/sql' : ''}?topic=${encodeURIComponent(t)}`} onClick={onClose} className="badge bg-raised py-1 hover:text-accent">{t}</Link>)}</div></section>
    <section className="mt-6 border-t border-line pt-5"><h3 className="font-semibold">Listed by {plural(q.company_count, 'company', 'companies')}</h3>
      <p className="mb-2 text-sm text-mute">Latest list each company has it in, and that company's own frequency score out of 100. Snapshot from 1 June 2025.</p><CompanyList id={q.id} /></section>
  </>}</Load></Dialog>;
}

export function QuestionRow({ q, mode, topic }) {
  const o = useOverlay(), act = useAction(), [done, setDone] = useState(isDone(q.status)), company = mode === 'company';
  useEffect(() => setDone(isDone(q.status)), [q.status]);
  const toggle = async () => { setDone(!done); const s = done ? 'attempted' : 'solved'; if (!await act('PUT', `/questions/${q.id}/status`, { status: s }, `Marked ${s}`)) setDone(done); };
  const cell = 'px-3 py-2.5 align-middle';
  return <tr className="cursor-pointer border-t border-line transition-colors hover:bg-raised/50" onClick={e => { if (!e.target.closest('button,a,select')) o.question(q.id, q.title); }}>
    {mode === 'todo' && <td className="w-9 py-2.5 pl-2"><Checkbox checked={done} label={`${q.title} solved`} onChange={toggle} /></td>}
    <td className={`${cell} min-w-0`}><button className={`text-left font-medium transition-colors hover:text-accent ${mode === 'todo' && done ? 'text-mute line-through' : ''}`} onClick={() => o.question(q.id, q.title)}>{q.title}</button>
      {mode === 'todo' && <p className="text-sm text-mute">{(q.topics ?? []).slice(0, 2).join(', ')}<span className="max-md:hidden">{q.topics?.length ? ', ' : ''}added {day(q.date_added)}</span></p>}
      {q.revision && <p className="flex items-center gap-1 text-sm text-mute"><CalendarCheck size={14} />Revision {day(q.revision.date)}</p>}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-mute md:hidden"><DifficultyBadge value={q.difficulty} />{company ? <span>Frequency {q.frequency}</span> : <span>{plural(q.company_count, 'company', 'companies')}</span>}
        <span>{company ? PERIOD[q.company_period] : `${PRIORITY[q.priority]} priority`}</span><StatusSelector id={q.id} title={q.title} value={q.status} /></div></td>
    <td className={`${cell} max-md:hidden`}><DifficultyBadge value={q.difficulty} /></td>
    {company ? <><td className={`${cell} text-sm text-mute max-xl:hidden`}>{[...new Set([topic, ...(q.topics ?? [])])].filter(Boolean).slice(0, 2).join(', ')}</td><td className={`${cell} text-right tabular-nums max-md:hidden`}>{q.frequency}</td><td className={`${cell} text-sm text-mute max-lg:hidden`}>{PERIOD[q.company_period]}</td></>
      : <><td className={`${cell} text-right tabular-nums max-md:hidden`}>{q.company_count}</td><td className={`${cell} max-lg:hidden`}><PriorityBadge value={q.priority} /></td></>}
    <td className={`${cell} max-md:hidden`}><StatusSelector id={q.id} title={q.title} value={q.status} /></td>
    <td className="py-2.5 pr-2 text-right whitespace-nowrap"><StopwatchButton q={q} />
      <a className="btn-icon tip-left max-md:hidden" href={q.leetcode_url} target="_blank" rel="noreferrer" data-tip="Open on LeetCode" aria-label={`Open ${q.title} on LeetCode`}><ExternalLink size={16} /></a>
      <button className={`btn-icon tip-left ${q.revision ? 'text-accent' : ''}`} data-tip={q.revision ? 'Reschedule revision' : 'Add to revision'} aria-label={`${q.revision ? 'Reschedule revision of' : 'Add to revision:'} ${q.title}`} onClick={() => o.revise(q)}>{q.revision ? <CalendarCheck size={17} /> : <CalendarPlus size={17} />}</button>
      {q.in_list ? <button className={`btn-icon tip-left ${mode === 'todo' ? '' : 'text-good'}`} data-tip={mode === 'todo' ? 'Remove from list' : 'In your to-do list. Click to remove'} aria-label={`Remove ${q.title} from to-do`} onClick={() => o.removeFromList(q)}>{mode === 'todo' ? <ListX size={17} /> : <Check size={17} />}</button>
        : <button className="btn-icon tip-left" data-tip="Add to to-do" aria-label={`Add ${q.title} to to-do`} onClick={() => act('PUT', `/questions/${q.id}/list`, undefined, 'Added to your to-do list')}><Plus size={18} /></button>}</td></tr>;
}

// Filters live in the URL, so they survive a reload and the back button
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const get = k => params.get(k) ?? '';
  const set = changes => setParams(p => { const n = new URLSearchParams(p); if (!('page' in changes)) n.delete('page'); for (const [k, v] of Object.entries(changes)) v ? n.set(k, v) : n.delete(k); return n; }, { replace: !('page' in changes) });
  return { get, set };
}

// The table behind the pattern, SQL, company and to-do pages
export function QuestionTable({ mode = 'pattern', fixed, sorts, hideStatus, empty, children }) {
  const { get, set } = useFilters(), [text, setText] = useState(get('q')), first = useRef(true), top = useRef();
  useEffect(() => { if (first.current) { first.current = false; return; } const t = setTimeout(() => set({ q: text.trim() }), 200); return () => clearTimeout(t); }, [text]);
  const sort = sorts.includes(get('sort')) ? get('sort') : sorts[0], page = Number(get('page')) || 0;
  const query = new URLSearchParams();
  for (const k of ['topic', 'difficulty', 'priority', 'status', 'company', 'q']) if (get(k)) query.set(k, get(k));
  query.set('sort', sort === 'priority' ? 'companies' : sort); // priority is a banding of the company count
  if (page) query.set('page', page);
  for (const [k, v] of Object.entries(fixed)) query.set(k, v);
  const path = `/questions?${query}`, r = useApi(path);
  const active = ['q', 'difficulty', 'priority', ...(hideStatus ? [] : ['status']), ...(mode === 'todo' ? ['topic', 'company'] : [])].filter(get);
  const clear = () => { first.current = true; setText(''); set(Object.fromEntries(active.map(k => [k, '']))); };
  useEffect(() => { if (page && r.data && r.path === path && !r.data.items.length) set({}); }, [r.data]);
  const o = useOverlay(), open = (r.data?.items ?? []).filter(q => !isDone(q.status));
  const surprise = () => { const q = open[Math.floor(Math.random() * open.length)]; o.question(q.id, q.title); };
  const go = p => { set({ page: String(p) }); top.current.scrollIntoView(); };
  const head = 'px-3 py-2.5 font-medium';
  return <div ref={top} className="min-w-0 scroll-mt-32">
    <div className="mb-3 flex flex-wrap gap-2"><SearchBar label="Search by title" className="w-full sm:w-52" value={text} onChange={e => setText(e.target.value)} />{children}
      <FilterDropdown label="Difficulty" any="Any difficulty" options={LEVEL} value={get('difficulty')} onChange={v => set({ difficulty: v })} />
      <FilterDropdown label="Priority" any="Any priority" options={PRIORITY} value={get('priority')} onChange={v => set({ priority: v })} />
      {!hideStatus && <FilterDropdown label="Status" any="Any status" options={STATUS_FILTER} value={get('status')} onChange={v => set({ status: v })} />}
      <FilterDropdown label="Sort" options={Object.fromEntries(sorts.map(s => [s, SORT[s]]))} value={sort} onChange={v => set({ sort: v })} />
      {active.length > 0 && <button className="btn h-10 border-transparent bg-transparent text-accent" onClick={clear}>Clear filters</button>}
      <button className="btn tip-left h-10 sm:ml-auto" disabled={!open.length} data-tip="A random unsolved question from this page" onClick={surprise}><Shuffle size={16} />Pick for me</button></div>
    <Load of={r} rows={8}>{({ total, items, pageSize }) => !items.length
      ? active.length ? <EmptyState title="No questions match these filters" action={<button className="btn" onClick={clear}>Clear filters</button>} /> : empty
      : <><div className={`panel transition-opacity ${r.path === path ? '' : 'opacity-60'}`}><table className="w-full"><thead className="text-left text-sm text-mute"><tr>
          {mode === 'todo' && <th className="w-9"><span className="sr-only">Done</span></th>}<th className={head}>{plural(total, 'question')}</th><th className={`${head} max-md:hidden`}>Difficulty</th>
          {mode === 'company' ? <><th className={`${head} max-xl:hidden`}>Pattern</th><th className={`${head} text-right max-md:hidden`}>Frequency</th><th className={`${head} max-lg:hidden`}>Latest list</th></>
            : <><th className={`${head} text-right max-md:hidden`}>Companies</th><th className={`${head} max-lg:hidden`}>Priority</th></>}
          <th className={`${head} max-md:hidden`}>Your status</th><th className={`${head} text-right`}><span className="max-md:sr-only">Actions</span></th></tr></thead>
          <tbody>{items.map(q => <QuestionRow key={q.id} q={q} mode={mode} topic={get('topic')} />)}</tbody></table></div>
        {total > pageSize && <nav aria-label="Pages" className="mt-4 flex items-center justify-between"><button className="btn" disabled={!page} onClick={() => go(page - 1)}>Previous</button>
          <span className="text-sm text-mute tabular-nums">Page {page + 1} of {Math.ceil(total / pageSize)}</span><button className="btn" disabled={(page + 1) * pageSize >= total} onClick={() => go(page + 1)}>Next</button></nav>}</>}</Load>
    <p className="mt-6 text-[13px] text-mute">Priority reflects how many companies list a question: high for 10 or more, medium for 3 to 9, low for 1 or 2.</p><Snapshot /></div>;
}

// Pattern list beside the table on wide screens, a dropdown on narrow ones. groups: [[heading, topics]]
export function PatternSelector({ groups, value, allLabel, onChange }) {
  const [q, setQ] = useState('');
  const Item = ({ name, label = name, hint }) => <li><button aria-current={value === name || undefined} onClick={() => onChange(name)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors ${value === name ? 'bg-accent/15 font-medium' : 'text-mute hover:bg-raised hover:text-ink'}`}>
    <span className="min-w-0">{label}</span><span className="text-sm text-mute tabular-nums">{hint}</span></button></li>;
  const match = groups.map(([h, l]) => [h, l.filter(t => t.name.toLowerCase().includes(q.trim().toLowerCase()))]).filter(([, l]) => l.length);
  return <><select aria-label="Pattern" value={value} onChange={e => onChange(e.target.value)} className="field xl:hidden"><option value="">{allLabel}</option>{groups.map(([h, l]) => <optgroup key={h} label={h}>{l.map(t => <option key={t.name} value={t.name}>{t.name} ({t.total})</option>)}</optgroup>)}</select>
    <nav aria-label="Patterns" className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pr-1 max-xl:hidden"><SearchBar label="Find a pattern" className="mb-3 p-0.5" value={q} onChange={e => setQ(e.target.value)} />
      {!q && <ul className="mb-3"><Item name="" label={allLabel} /></ul>}
      {match.map(([h, l]) => <div key={h} className="mb-4"><h2 className="mb-1 px-2.5 text-sm font-medium">{h}</h2><ul>{l.map(t => <Item key={t.name} name={t.name} hint={t.total} />)}</ul></div>)}{!match.length && <p className="px-2.5 text-sm text-mute">No pattern matches "{q}".</p>}</nav></>;
}
