import { useState } from 'react';
import { Link } from 'react-router';
import { Building2, Check, Flame, Plus, Shapes } from 'lucide-react';
import { useApi } from '../api.js';
import { DifficultyBadge, EmptyState, LEVEL, Load, plural, ProgressBar, Section, share, shareText, useAction } from './ui.jsx';
import { useOverlay } from './overlay.jsx';
import { StopwatchButton } from './stopwatch.jsx';

export const LEVEL_TONE = { EASY: 'bg-good', MEDIUM: 'bg-warn', HARD: 'bg-bad' };
const LABELS = [[80, 'Strong coverage', 'bg-good/10 text-good'], [60, 'Good coverage', 'bg-good/10 text-good'], [40, 'Developing coverage', 'bg-accent/15 text-ink'], [20, 'Needs improvement', 'bg-warn/10 text-warn'], [0, 'Early preparation', 'bg-raised text-mute']];
export function CoverageLabel({ solved, total }) {
  const [, text, tone] = LABELS.find(([min]) => share(solved, total) >= min);
  return <span className={`badge ${tone}`}>{text}</span>;
}
export const CoverageNote = () => <p className="mt-4 max-w-3xl text-[13px] text-mute">Coverage is the share of a company's all-time question list that you have marked Solved or Mastered. It is not a chance of passing an interview.</p>;

export const Meter = ({ solved, total, label, className = '', tone = 'bg-accent' }) => <div role="progressbar" aria-label={label} aria-valuenow={share(solved, total)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${solved} of ${total}`} className={`h-2 overflow-hidden rounded-full bg-raised ${className}`}>
  <div className={`bar h-full rounded-full ${tone}`} style={{ '--w': (total ? 100 * solved / total : 0) + '%' }} /></div>;

export function Ring({ solved, total, label, tone = 'accent' }) {
  return <div role="img" aria-label={`${label}: ${shareText(solved, total)}, ${solved} of ${total}`} className="relative grid size-32 shrink-0 place-items-center">
    <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90"><circle cx="50" cy="50" r="44" fill="none" strokeWidth="8" className="stroke-raised" />
      {solved > 0 && <circle cx="50" cy="50" r="44" fill="none" strokeWidth="8" strokeLinecap="round" pathLength="100" strokeDasharray={`${100 * solved / total} 100`} className={`transition-[stroke-dasharray] duration-500 ${tone === 'other' ? 'stroke-other' : 'stroke-accent'}`} />}</svg>
    <span className="text-2xl font-semibold tabular-nums">{shareText(solved, total)}</span></div>;
}
export const Levels = ({ levels, className = 'grid gap-4 sm:grid-cols-3' }) => <div className={className}>{Object.entries(LEVEL).map(([k, l]) => <ProgressBar key={k} label={l} value={levels[k][0]} total={levels[k][1]} detail={`${levels[k][0]} of ${levels[k][1]}`} tone={LEVEL_TONE[k]} />)}</div>;

const levelText = levels => Object.entries(LEVEL).map(([k, l]) => `${l} ${levels[k][0]}/${levels[k][1]}`).join(', ');
const ORDER = { listed: 'Suggested order', low: 'Lowest completion', high: 'Highest completion', left: 'Most remaining' };
const by = { low: (a, b) => a.solved / a.total - b.solved / b.total || b.total - a.total, high: (a, b) => b.solved / b.total - a.solved / a.total || b.total - a.total, left: (a, b) => b.total - b.solved - a.total + a.solved };

// Bar chart of completion per pattern, one bar per row, each opening its questions. company: limits it to that company's list.
export function PatternCompletion({ company, compact, title = 'Pattern completion' }) {
  const r = useApi('/topics' + (company ? `?company=${encodeURIComponent(company)}` : '')), [picked, setKind] = useState('DSA'), [order, setOrder] = useState('listed'), [all, setAll] = useState(false);
  return <Section title={title} note={company ? "Solved or mastered, out of this company's questions with the pattern" : 'Solved or mastered, out of every question with the pattern'}
    action={compact && !company && <Link className="link shrink-0 text-sm" to="/analytics">Full analytics</Link>}><Load of={r}>{t => {
    const kinds = ['DSA', 'Techniques', 'SQL'].filter(k => t.overall[k]), kind = kinds.includes(picked) ? picked : kinds[0], sum = t.overall[kind];
    if (!sum) return <p className="text-mute">No questions in the dataset.</p>;
    const main = { DSA: t.main, Techniques: t.techniques, SQL: t.sql }[kind].filter(x => x.total), more = kind === 'DSA' ? t.other : [], list = all ? [...main, ...more] : main;
    const shown = order === 'listed' ? list : [...list].sort(by[order]);
    const to = name => company ? `/companies/${company}?topic=${encodeURIComponent(name)}` : `/patterns${kind === 'SQL' ? '/sql' : ''}?topic=${encodeURIComponent(name)}`;
    return <><div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3"><div role="group" aria-label="Question type" className="flex rounded-lg border border-line p-0.5">{kinds.map(k => <button key={k} aria-pressed={k === kind} className={`tab ${k === kind ? 'tab-on' : ''}`} onClick={() => setKind(k)}>{k}</button>)}</div>
        <p className="text-sm"><span className="font-medium">{shareText(sum.solved, sum.total)} complete</span><span className="text-mute">. {sum.solved} solved, {sum.total - sum.solved} remaining of {sum.total}</span></p>
        {!compact && <select aria-label="Order patterns" className="field w-auto sm:ml-auto" value={order} onChange={e => setOrder(e.target.value)}>{Object.entries(ORDER).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}</div>
      {!compact && <div className="mb-6"><Levels levels={sum.levels} /></div>}
      <ul className={compact ? 'grid gap-x-8 sm:grid-cols-2' : ''}>{shown.map(x => <li key={x.name}><Link to={to(x.name)} title={levelText(x.levels)} aria-label={`${x.name}: ${shareText(x.solved, x.total)} complete, ${x.solved} solved, ${x.total - x.solved} remaining. ${levelText(x.levels)}`}
          className={`group -mx-2 grid items-center gap-x-4 gap-y-1 rounded-lg px-2 py-1.5 transition-colors hover:bg-raised/60 pointer-coarse:py-2.5 ${compact ? 'grid-cols-[1fr_auto]' : 'grid-cols-[1fr_auto] md:grid-cols-[12rem_minmax(0,1fr)_3rem_15rem]'}`}>
          <span className={`text-sm group-hover:text-accent ${compact ? '' : 'md:truncate'}`}>{x.name}</span>
          <Meter solved={x.solved} total={x.total} className={`max-md:order-last max-md:col-span-2 ${compact ? 'order-last col-span-2' : ''}`} />
          <span className="text-right text-sm tabular-nums">{shareText(x.solved, x.total)}{compact && <span className="ml-2 text-mute">{x.solved}/{x.total}</span>}</span>
          {!compact && <span className="order-last col-span-2 text-[13px] text-mute tabular-nums md:col-span-1">{x.solved} of {x.total}, {x.total - x.solved} left<span className="block">{levelText(x.levels)}</span></span>}</Link></li>)}</ul>
      {!compact && more.length > 0 && <button className="btn mt-3" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show main patterns only' : `Show ${more.length} more topics`}</button>}</>; }}</Load></Section>;
}

export function TopCompanies() {
  const r = useApi('/readiness?top=5');
  return <Section title="Company readiness" note="Your five highest, among companies with 20 or more questions" action={<Link className="link shrink-0 text-sm" to="/readiness">View all companies</Link>}><Load of={r}>{list => list[0].solved === 0 ? <p className="text-mute">Mark a question solved and every company that lists it moves up here.</p>
    : <ol className="space-y-3">{list.filter(c => c.solved).map(c => <li key={c.slug}><Link to={`/companies/${c.slug}`} className="group block"><span className="mb-1.5 flex justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium group-hover:text-accent">{c.name}</span><span className="tabular-nums">{shareText(c.solved, c.total)}<span className="ml-2 text-mute">{c.solved}/{c.total}</span></span></span>
      <Meter solved={c.solved} total={c.total} label={c.name} /></Link></li>)}</ol>}</Load></Section>;
}

const PICKS = [['companies', 'Low-coverage companies', Building2], ['patterns', 'Weak patterns', Shapes], ['frequent', 'Most listed', Flame]];
export function Recommended() {
  const r = useApi('/recommendations'), [kind, setKind] = useState('companies'), o = useOverlay(), act = useAction();
  return <Section title="Recommended questions" note={{ companies: 'The top unsolved question at the companies you have covered least, among those with 20 or more questions', patterns: 'The most listed unsolved question in your least complete patterns', frequent: 'Unsolved questions that the most companies list' }[kind]}>
    <div role="group" aria-label="Recommend by" className="mb-2 flex flex-wrap gap-1">{PICKS.map(([k, l, Icon]) => <button key={k} aria-pressed={k === kind} className={`tab ${k === kind ? 'tab-on' : ''}`} onClick={() => setKind(k)}><Icon size={15} />{l}</button>)}</div>
    <Load of={r}>{data => data[kind].length ? <ul className="divide-y divide-line">{data[kind].map(q => <li key={q.id} className="flex items-center gap-3 py-2.5"><div className="min-w-0 flex-1"><button className="text-left font-medium transition-colors hover:text-accent" onClick={() => o.question(q.id, q.title)}>{q.title}</button>
        <p className="text-sm text-mute">{q.for ? `${q.for}, ${shareText(q.solved, q.total)} covered` : `Listed by ${plural(q.company_count, 'company', 'companies')}`}</p></div><DifficultyBadge value={q.difficulty} /><StopwatchButton q={q} />
        {q.in_list ? <span className="grid size-9 place-items-center text-good" role="img" aria-label="In your to-do list"><Check size={17} /></span>
          : <button className="btn-icon tip-left" data-tip="Add to to-do" aria-label={`Add ${q.title} to to-do`} onClick={() => act('PUT', `/questions/${q.id}/list`, undefined, 'Added to your to-do list')}><Plus size={18} /></button>}</li>)}</ul>
      : <EmptyState title="Nothing left to recommend here" />}</Load></Section>;
}
