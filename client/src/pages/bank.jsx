import { useRef, useState } from 'react';
import { Scale, TrendingUp } from 'lucide-react';
import { Link, NavLink, useNavigate, useParams } from 'react-router';
import { useApi } from '../api.js';
import { BarChart, Combobox, day, EmptyState, isDone, Load, Page, plural, ProgressBar, SearchBar, shareText, Snapshot, STATUS } from '../components/ui.jsx';
import { CoverageLabel, CoverageNote, Levels, PatternCompletion, Ring } from '../components/coverage.jsx';
import { PatternSelector, QuestionTable, useFilters } from '../components/questions.jsx';

const SQL_GROUPS = [['Reading rows', 4], ['Grouping', 3], ['Joins', 4], ['Subqueries and sets', 5], ['Window functions and beyond', 5]];
// Regroups the 21 SQL patterns for browsing, by name so order changes on the server cannot misplace one
const SQL_ORDER = ['Basic SELECT Queries', 'WHERE and Filtering', 'DISTINCT', 'ORDER BY and LIMIT', 'Aggregate Functions', 'GROUP BY', 'HAVING', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'Multiple Table Joins',
  'Subqueries', 'Correlated Subqueries', 'EXISTS and NOT EXISTS', 'UNION and UNION ALL', 'CASE WHEN', 'Window Functions', 'ROW_NUMBER', 'RANK and DENSE_RANK', 'Common Table Expressions (CTEs)', 'Advanced SQL Queries'];
function sqlGroups(sql) {
  let at = 0;
  return SQL_GROUPS.map(([h, n]) => [h, SQL_ORDER.slice(at, at += n).map(name => sql.find(t => t.name === name)).filter(Boolean)]);
}

export function Patterns({ category }) {
  const { get, set } = useFilters(), r = useApi('/topics'), sql = category === 'SQL', topic = get('topic'), technique = r.data?.techniques.some(t => t.name === topic);
  return <Page title={topic || (sql ? 'SQL Questions' : 'Pattern-wise Questions')} parent={topic ? [sql ? '/patterns/sql' : '/patterns', sql ? 'SQL Questions' : 'Pattern-wise Questions'] : undefined}
    note={sql ? 'The dataset only tags these as "Database", so the SQL patterns were assigned by hand from the usual solution.' : technique ? 'A short study list for this technique, chosen by hand. Other questions in the bank may use it too.' : topic === 'Intervals' ? 'The dataset has no Intervals topic. These questions were chosen by title.' : 'Ranked by how many companies list each question. Select one to see its companies and add notes.'}
    action={<nav aria-label="Question type" className="flex rounded-lg border border-line p-0.5">{[['/patterns', 'DSA'], ['/patterns/sql', 'SQL']].map(([to, l]) => <NavLink key={to} to={to} end className={({ isActive }) => `tab ${isActive ? 'tab-on' : ''}`}>{l}</NavLink>)}</nav>}>
    <div className="grid items-start gap-x-6 gap-y-3 xl:grid-cols-[15rem_minmax(0,1fr)]">
      <Load of={r} rows={6}>{t => <PatternSelector key={category} value={topic} onChange={v => set({ topic: v })} allLabel={sql ? 'All SQL questions' : 'All DSA questions'} groups={sql ? sqlGroups(t.sql) : [['Main patterns', t.main], ['Interview techniques', t.techniques], ['Other topics', t.other]]} />}</Load>
      <QuestionTable key={category} fixed={{ category }} sorts={['companies', 'title', 'easiest', 'hardest']} empty={<EmptyState title="No questions in the dataset use this pattern">Choose another pattern to keep going.</EmptyState>} /></div></Page>;
}

const companyItems = list => list.map(c => ({ key: c.slug, label: c.name, hint: c.questions }));
const topicItems = t => [...t.main, ...t.techniques, ...t.sql, ...t.other].filter(x => x.total).map(x => ({ key: x.name, label: x.name, hint: x.total }));

export function CompanyIndex() {
  const r = useApi('/companies', { fixed: true }), [q, setQ] = useState('');
  return <Page title="Company-wise Questions" note="Choose a company to see its questions and filter them by pattern."><Load of={r}>{all => { const list = all.filter(c => c.name.toLowerCase().includes(q.trim().toLowerCase())); return <>
    <SearchBar label={`Search ${all.length} companies`} className="mb-4 max-w-md" value={q} onChange={e => setQ(e.target.value)} />
    {list.length ? <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{list.map(c => <li key={c.slug}><Link to={`/companies/${c.slug}`} className="panel flex items-baseline justify-between gap-3 px-4 py-3 transition-colors hover:border-accent/60 hover:bg-raised">
      <span className="min-w-0 font-medium">{c.name}</span><span className="text-sm text-mute tabular-nums">{c.questions}</span></Link></li>)}</ul>
      : <EmptyState title={`No company matches "${q}"`} action={<button className="btn" onClick={() => setQ('')}>Show all companies</button>} />}</>; }}</Load><Snapshot /></Page>;
}
function Coverage({ slug, onImprove }) {
  const r = useApi(`/readiness/${encodeURIComponent(slug)}`);
  return <Load of={r} rows={3}>{c => c.total ? <section aria-label="Your coverage" className="panel mb-5 p-5"><div className="flex flex-wrap items-center gap-x-8 gap-y-5"><Ring solved={c.solved} total={c.total} label="Coverage" />
      <div className="min-w-0 flex-1 basis-72"><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl">{c.solved} of {plural(c.total, 'question')} solved</h2><CoverageLabel {...c} /></div>
        <p className="mt-1 mb-4 text-mute">{c.total - c.solved} remaining. Ranked {c.rank} of {c.ranked} {c.total >= 20 ? 'companies with 20 or more questions' : 'companies'} by your coverage.</p><Levels levels={c.levels} /></div>
      <div className="flex flex-wrap gap-2"><button className="btn btn-main" disabled={c.solved === c.total} onClick={onImprove}><TrendingUp size={16} />Improve my coverage</button><Link className="btn" to={`/compare?a=${c.slug}`}><Scale size={16} />Compare</Link></div></div>
      <div className="mt-6 border-t border-line pt-5"><h3 className="font-semibold">Your progress over 12 weeks</h3><p className="mb-6 text-sm text-mute">Questions solved from this company's list, counted at the end of each week. Imported questions count from the day you imported them.</p>
        <BarChart label={`Questions solved for ${c.name} by week`} min={5} keep="last" items={c.weeks.map(w => ({ key: w.date, label: day(w.date), value: w.solved, text: w.solved, tip: `Week of ${day(w.date)}: ${w.solved} solved, ${shareText(w.solved, c.total)}` }))} /></div><CoverageNote /></section>
    : <p className="panel mb-5 p-5 text-mute">The dataset has no all-time list for {c.name}, so its coverage cannot be worked out.{' '}Any questions below come from its recent lists.</p>}</Load>;
}
export function Company() {
  const list = useRef();
  const { slug } = useParams(), go = useNavigate(), { get, set } = useFilters(), topics = useApi(`/topics?company=${encodeURIComponent(slug)}`), companies = useApi('/companies', { fixed: true });
  return <Load of={companies}>{all => { const c = all.find(x => x.slug === slug);
    if (!c) return <Page title="Company not found"><EmptyState title="This company is not in the dataset" action={<Link className="btn" to="/companies">Choose a company</Link>} /></Page>;
    return <Page title={c.name} parent={['/readiness', 'Company Readiness']}>
      <Coverage key={'coverage-' + slug} slug={slug} onImprove={() => { set({ topic: '', difficulty: '', priority: '', status: 'open', sort: 'improve' }); list.current.scrollIntoView({ block: 'start' }); }} />
      <div className="mb-5"><PatternCompletion key={'patterns-' + slug} company={slug} compact /></div>
      <div ref={list} className="panel mb-5 grid scroll-mt-32 gap-4 p-4 sm:scroll-mt-20 md:grid-cols-2"><div><p className="mb-1.5 text-sm text-mute">Company</p><Combobox label="Switch company" value={c.name} items={companyItems(all)} onPick={i => go(`/companies/${i.key}`)} /></div>
        <div><p className="mb-1.5 text-sm text-mute">Pattern</p><Combobox label="Search patterns" placeholder="All patterns. Try Sliding Window or LEFT JOIN" value={get('topic')} message="This company has no questions with that pattern"
          items={topics.data ? [{ key: '', label: 'All patterns', hint: c.questions }, ...topicItems(topics.data)] : []} onPick={i => set({ topic: i.key })} /></div></div>
      {get('sort') === 'improve' && <p className="mb-3 text-mute">Best next questions for {c.name}: highest company frequency first, then easier ones, then your weakest patterns. Use the plus button to add one to your to-do list.</p>}
      <QuestionTable key={slug} mode="company" fixed={{ company: slug }} sorts={['frequency', 'improve', 'companies', 'title', 'easiest', 'hardest']} empty={<EmptyState title={`${c.name} has no questions here`} action={<button className="btn" onClick={() => set({ topic: '' })}>Show all patterns</button>} />} /></Page>; }}</Load>;
}

export function Todo() {
  const { get, set } = useFilters(), stats = useApi('/stats'), topics = useApi('/topics'), companies = useApi('/companies', { fixed: true });
  const n = stats.data?.list_status ?? {}, total = Object.values(n).reduce((a, b) => a + b, 0), done = Object.keys(n).filter(isDone).reduce((a, k) => a + n[k], 0), status = get('status');
  return <Page title="My To-Do List" note="Tick a question when you solve it, or pick a more exact status." action={total > 0 && <div className="w-56"><ProgressBar label="Solved" value={done} total={total} tone="bg-good" /></div>}>
    <div role="group" aria-label="Filter by status" className="mb-4 flex gap-1 overflow-x-auto border-b border-line pb-2">{[['', 'All'], ...Object.entries(STATUS)].map(([k, l]) => <button key={k} aria-pressed={status === k} className={`tab ${status === k ? 'tab-on' : ''}`} onClick={() => set({ status: k })}>{l}<span className="text-mute tabular-nums">{k ? n[k] ?? 0 : total}</span></button>)}</div>
    <QuestionTable mode="todo" hideStatus fixed={{ list: 1 }} sorts={['added', 'priority', 'title', 'easiest', 'hardest']}
      empty={status ? <EmptyState title={`Nothing is marked ${STATUS[status]?.toLowerCase()}`} action={<button className="btn" onClick={() => set({ status: '' })}>Show all questions</button>} />
        : <EmptyState title="Your list is empty" action={<div className="flex justify-center gap-2"><Link className="btn btn-main" to="/patterns">Browse patterns</Link><Link className="btn" to="/companies">Browse companies</Link></div>}>Add questions you plan to solve and track them here.</EmptyState>}>
      <Combobox label="Any pattern" className="w-full sm:w-44" value={get('topic')} items={topics.data ? [{ key: '', label: 'Any pattern' }, ...topicItems(topics.data).map(({ key, label }) => ({ key, label }))] : []} onPick={i => set({ topic: i.key })} />
      <Combobox label="Any company" className="w-full sm:w-44" value={companies.data?.find(c => c.slug === get('company'))?.name} items={companies.data ? [{ key: '', label: 'Any company' }, ...companies.data.map(c => ({ key: c.slug, label: c.name }))] : []} onPick={i => set({ company: i.key })} /></QuestionTable></Page>;
}
