import { useState } from 'react';
import { Link } from 'react-router';
import { useApi } from '../api.js';
import { Combobox, EmptyState, Load, Page, plural, Section, share, shareText } from '../components/ui.jsx';
import { CoverageLabel, CoverageNote, Levels, Meter, Ring } from '../components/coverage.jsx';
import { QuestionTable, useFilters } from '../components/questions.jsx';

const TONE = ['accent', 'other'], BG = ['bg-accent', 'bg-other'], enc = encodeURIComponent;
const Key = ({ i, name }) => <span className="inline-flex min-w-0 items-center gap-2"><span aria-hidden className={`size-2.5 shrink-0 rounded-full ${BG[i]}`} /><span className="truncate">{name}</span></span>;

function Overlap({ pair: [a, b] }) {
  const path = `/questions?company=${enc(a.slug)}&also=${enc(b.slug)}`, both = useApi(path), done = useApi(path + '&status=done');
  return <Section title="Questions they share" note="Solve a shared question once and it counts for both companies"><Load of={both} rows={2}>{({ total }) => {
    const parts = [[`Only ${a.name}`, a.total - total, 'bg-accent'], ['Both', total, 'bg-ink'], [`Only ${b.name}`, b.total - total, 'bg-other']];
    return <><div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-full">{parts.map(([l, n, tone]) => n > 0 && <span key={l} className={`min-w-1 transition-[flex-grow] duration-500 ${tone}`} style={{ flexGrow: n, flexBasis: 0 }} />)}</div>
      <dl className="mt-4 grid grid-cols-3 gap-3">{parts.map(([l, n, tone]) => <div key={l}><dt className="flex items-start gap-2 text-sm text-mute"><span aria-hidden className={`mt-1.5 size-2.5 shrink-0 rounded-full ${tone}`} />{l}</dt><dd className="mt-0.5 text-xl font-semibold tabular-nums">{n}</dd></div>)}</dl>
      {done.data && total > 0 && <p className="mt-4 text-mute">You have solved {done.data.total} of the {plural(total, 'shared question')}.</p>}</>; }}</Load></Section>;
}

function PatternRows({ pair }) {
  const [by, setBy] = useState('list'), lists = [useApi(`/topics?company=${enc(pair[0].slug)}`), useApi(`/topics?company=${enc(pair[1].slug)}`)];
  const failed = lists.find(r => r.error), data = !lists[0].data || !lists[1].data ? undefined : lists.map(r => r.data.main);
  // [part, whole] of one company for one pattern
  const value = (i, n) => { const t = data[i][n]; return by === 'list' ? [t.total, pair[i].total] : [t.solved, t.total]; };
  return <Section title="Pattern by pattern" note={by === 'list' ? "How much of each company's list uses the pattern. A question can use several." : "How much of each company's questions with the pattern you have solved"}>
    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3"><div role="group" aria-label="Compare patterns by" className="flex rounded-lg border border-line p-0.5">{[['list', 'What they ask'], ['solved', 'Your progress']].map(([k, l]) => <button key={k} aria-pressed={k === by} className={`tab ${k === by ? 'tab-on' : ''}`} onClick={() => setBy(k)}>{l}</button>)}</div>
      <p className="flex min-w-0 flex-wrap gap-x-4 text-sm">{pair.map((c, i) => <Key key={c.slug} i={i} name={c.name} />)}</p></div>
    <Load of={{ data, error: failed?.error, reload: () => lists.forEach(r => r.reload()) }}>{() => <ul className="grid gap-x-10 gap-y-4 lg:grid-cols-2">{data[0].map((t, n) => (t.total > 0 || data[1][n].total > 0) && <li key={t.name}><p className="mb-1 text-sm font-medium">{t.name}</p>
      {pair.map((c, i) => { const [part, whole] = value(i, n); return <Link key={c.slug} to={`/companies/${c.slug}?topic=${enc(t.name)}`} aria-label={`${c.name}, ${t.name}: ${shareText(part, whole)}, ${part} of ${whole}`} className="group -mx-2 grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-3 rounded-lg px-2 py-1 hover:bg-raised/60 pointer-coarse:py-2">
        <Meter solved={part} total={whole} tone={BG[i]} /><span className="text-right text-sm tabular-nums group-hover:text-accent">{shareText(part, whole)}<span className="ml-2 text-mute">{part}/{whole}</span></span></Link>; })}</li>)}</ul>}</Load></Section>;
}

export function Compare() {
  const r = useApi('/readiness'), { get, set } = useFilters();
  return <Page title="Compare companies" parent={['/readiness', 'Company Readiness']} note="Two companies side by side: your coverage, the questions they share and the patterns they ask."><Load of={r}>{all => {
    // Without a choice, start with the two longest lists
    const open = all.filter(c => c.total).sort((x, y) => y.total - x.total), find = k => open.find(c => c.slug === get(k));
    const a = find('a') ?? open.find(c => c.slug !== get('b')), b = [find('b'), ...open].find(c => c && c !== a), pair = [a, b];
    const items = skip => open.filter(c => c !== skip).map(c => ({ key: c.slug, label: c.name, hint: c.total })).sort((x, y) => x.label.localeCompare(y.label)), key = a.slug + ' ' + b.slug;
    return <><div className="mb-5 grid grid-cols-2 gap-3 sm:gap-6">{pair.map((c, i) => <section key={i} aria-label={c.name} className={`panel min-w-0 border-t-4 p-4 sm:p-5 ${i ? 'border-t-other' : 'border-t-accent'}`}>
        <Combobox label={i ? 'Second company' : 'First company'} value={c.name} items={items(pair[1 - i])} onPick={x => set({ a: a.slug, b: b.slug, [i ? 'b' : 'a']: x.key })} />
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3"><Ring solved={c.solved} total={c.total} label={`${c.name} coverage`} tone={TONE[i]} />
          <div className="min-w-0"><p className="font-semibold">{c.solved} of {c.total} solved</p><p className="mb-2 text-sm text-mute">{c.total - c.solved} remaining</p><CoverageLabel {...c} /></div></div>
        <div className="mt-5"><Levels levels={c.levels} className="grid gap-3" /></div><Link className="link mt-5 inline-block text-sm" to={`/companies/${c.slug}`}>Open {c.name}</Link></section>)}</div>
      <p className="mb-5">{lead(a, b)}</p>
      <div key={key} className="space-y-5"><Overlap pair={pair} /><PatternRows pair={pair} />
        <section><h2>Shared questions</h2><p className="mb-3 text-sm text-mute">Frequency and latest list are {a.name}'s.</p><QuestionTable mode="company" fixed={{ company: a.slug, also: b.slug }} sorts={['frequency', 'improve', 'companies', 'title', 'easiest', 'hardest']} empty={<EmptyState title={`${a.name} and ${b.name} share no questions`} />} /></section></div><CoverageNote /></>; }}</Load></Page>;
}
function lead(a, b) {
  if (!a.solved && !b.solved) return 'You have not solved a question from either list yet. A shared question below is the quickest start.';
  const [x, y] = a.solved / a.total >= b.solved / b.total ? [a, b] : [b, a], tied = share(x.solved, x.total) === share(y.solved, y.total);
  return tied ? `You have covered ${a.name} and ${b.name} about equally.` : `You have covered more of ${x.name} (${shareText(x.solved, x.total)}) than ${y.name} (${shareText(y.solved, y.total)}).`;
}
