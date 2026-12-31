import { useState } from 'react';
import { Link } from 'react-router';
import { Scale } from 'lucide-react';
import { useApi } from '../api.js';
import { BarChart, EmptyState, FilterDropdown, LEVEL, Load, Page, SearchBar, Section, shareText, Snapshot } from '../components/ui.jsx';
import { useFilters } from '../components/questions.jsx';
import { CoverageLabel, CoverageNote, Meter } from '../components/coverage.jsx';

const SORT = { high: 'Highest coverage', low: 'Lowest coverage', name: 'Company name', left: 'Most remaining' };
const by = { low: (a, b) => a.solved / a.total - b.solved / b.total || b.total - a.total, name: (a, b) => a.name.localeCompare(b.name), left: (a, b) => b.total - b.solved - a.total + a.solved };

export function Readiness() {
  const r = useApi('/readiness'), { get, set } = useFilters(), [count, setCount] = useState(50), [q, setQ] = useState(''), sort = SORT[get('sort')] ? get('sort') : 'high';
  return <Page title="Company Readiness" note="How much of each company's question list you have solved. One solved question counts for every company that lists it." action={<Link className="btn" to="/compare"><Scale size={16} />Compare two companies</Link>}><Load of={r} rows={10}>{all => {
    const small = get('size') === 'all', place = c => small ? c.rank_all : c.rank, ranked = all.filter(c => c.total >= (small ? 1 : 20)), none = all.filter(c => !c.total), match = ranked.filter(c => c.name.toLowerCase().includes(q.trim().toLowerCase())), list = by[sort] ? match.sort(by[sort]) : match, cell = 'px-3 py-3 text-right tabular-nums max-md:hidden';
    return <><div className="mb-4 flex flex-wrap gap-2"><SearchBar label={`Search ${ranked.length} companies`} className="w-full sm:w-72" value={q} onChange={e => setQ(e.target.value)} /><FilterDropdown label="Company size" options={{ 20: '20 or more questions', all: 'All companies' }} value={small ? 'all' : '20'} onChange={v => set({ size: v === 'all' ? v : '' })} /><FilterDropdown label="Sort" options={SORT} value={sort} onChange={v => set({ sort: v })} /></div>
      {list.length > 0 && <div className="mb-5"><Section title="Coverage by company" note={`${SORT[sort]}, ${Math.min(12, list.length)} of ${list.length} companies. Select a bar to open the company.`}>
        <BarChart key={sort + small} label="Coverage by company" unit="%" items={list.slice(0, 12).map(c => ({ key: c.slug, label: c.name, value: 100 * c.solved / c.total, text: shareText(c.solved, c.total), tip: `${c.name}: ${c.solved} of ${c.total} solved`, to: `/companies/${c.slug}` }))} /></Section></div>}
      {list.length ? <div className="panel"><table className="w-full"><thead className="text-sm text-mute"><tr><th className="px-3 py-2.5 text-left font-medium max-md:hidden">Rank</th><th className="px-3 py-2.5 text-left font-medium">Company</th><th className="w-1/4 px-3 py-2.5 text-left font-medium max-md:hidden">Coverage</th>
          {['Solved', 'Remaining', 'Total'].map(h => <th key={h} className="px-3 py-2.5 text-right font-medium max-md:hidden">{h}</th>)}{Object.values(LEVEL).map(l => <th key={l} className="px-3 py-2.5 text-right font-medium max-xl:hidden">{l}</th>)}</tr></thead>
        <tbody>{list.slice(0, count).map(c => <tr key={c.slug} className="border-t border-line transition-colors hover:bg-raised/50"><td className="px-3 py-3 text-mute tabular-nums max-md:hidden">{place(c)}</td>
          <td className="px-3 py-3"><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Link className="font-medium hover:text-accent" to={`/companies/${c.slug}`}>{c.name}</Link><CoverageLabel {...c} /></div>
            <div className="mt-2 md:hidden"><Meter solved={c.solved} total={c.total} label={`${c.name} coverage`} /><p className="mt-1.5 text-sm text-mute tabular-nums"><span className="font-medium text-ink">{shareText(c.solved, c.total)}</span>, rank {place(c)}. {c.solved} of {c.total} solved, {c.total - c.solved} remaining</p></div>
            <p className="mt-1 text-[13px] text-mute tabular-nums xl:hidden">{Object.entries(LEVEL).map(([k, l]) => `${l} ${c.levels[k][0]}/${c.levels[k][1]}`).join(', ')}</p></td>
          <td className="px-3 py-3 max-md:hidden"><div className="flex items-center gap-3"><Meter solved={c.solved} total={c.total} label={`${c.name} coverage`} className="flex-1" /><span className="w-11 text-right font-medium tabular-nums">{shareText(c.solved, c.total)}</span></div></td>
          <td className={cell}>{c.solved}</td><td className={cell}>{c.total - c.solved}</td><td className={cell}>{c.total}</td>{Object.keys(LEVEL).map(k => <td key={k} className="px-3 py-3 text-right text-sm text-mute tabular-nums max-xl:hidden">{c.levels[k][0]}/{c.levels[k][1]}</td>)}</tr>)}</tbody></table></div>
        : <EmptyState title={`No ranked company matches "${q}"`} action={<button className="btn" onClick={() => setQ('')}>Show all companies</button>} />}
      {list.length > count && <button className="btn mt-4 w-full" onClick={() => setCount(Infinity)}>Show all {list.length} companies</button>}
      <CoverageNote />{none.length > 0 && <details className="mt-3 text-[13px] text-mute"><summary>{none.length} companies are not ranked because the dataset has no all-time list for them</summary><p className="mt-2 max-w-3xl">{none.map(c => c.name).join(', ')}</p></details>}<Snapshot /></>; }}</Load></Page>;
}
