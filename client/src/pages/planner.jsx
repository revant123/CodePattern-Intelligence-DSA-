import { useState } from 'react';
import { Link } from 'react-router';
import { useApi } from '../api.js';
import { addDays, DifficultyBadge, EmptyState, full, Load, OUTCOME, Page, plural } from '../components/ui.jsx';
import { RevisionCalendar, RevisionList } from '../components/revision.jsx';
import { useOverlay } from '../components/overlay.jsx';

const QuestionTitle = ({ q }) => { const o = useOverlay(); return <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><button className="text-left font-medium hover:text-accent" onClick={() => o.question(q.question_id, q.title)}>{q.title}</button><DifficultyBadge value={q.difficulty} /></div>; };

export function Planner() {
  const r = useApi('/revisions'), [tab, setTab] = useState(null);
  return <Page title="Weekly Revision Planner"><Load of={r}>{data => {
    const { today, week, pending, completed } = data, end = addDays(week, 6);
    const buckets = { overdue: ['Overdue', pending.filter(x => x.date < today)], week: ['This week', pending.filter(x => x.date >= today && x.date <= end)], next: ['Next week', pending.filter(x => x.date > end && x.date <= addDays(end, 7))],
      later: ['Later', pending.filter(x => x.date > addDays(end, 7))], done: ['Completed', completed] };
    const on = tab ?? (buckets.overdue[1].length ? 'overdue' : 'week'), items = buckets[on][1];
    return <><RevisionCalendar data={data} />
      <div role="group" aria-label="Revision buckets" className="mb-3 flex gap-1 overflow-x-auto">{Object.entries(buckets).map(([k, [l, list]]) => (k !== 'later' || list.length > 0 || on === k) && <button key={k} aria-pressed={on === k} className={`tab ${on === k ? 'tab-on' : ''}`} onClick={() => setTab(k)}>{l}<span className={`tabular-nums ${k === 'overdue' && list.length ? 'text-warn' : 'text-mute'}`}>{list.length}</span></button>)}</div>
      {!items.length ? <EmptyState title={on === 'done' ? 'No completed revisions yet' : on === 'overdue' ? 'Nothing is overdue' : 'Nothing scheduled here'} action={on !== 'overdue' && <Link className="btn" to="/todo">Choose a question to revise</Link>} />
        : on !== 'done' ? <RevisionList items={items} today={today} />
        : <ul className="panel divide-y divide-line">{items.map(x => <li key={x.id} className="px-4 py-3"><QuestionTitle q={x} /><p className="text-sm text-mute">{full(x.date)}, {OUTCOME[x.outcome].toLowerCase()}</p>{x.notes && <p className="text-sm whitespace-pre-wrap">{x.notes}</p>}</li>)}</ul>}</>;
  }}</Load></Page>;
}

export function RevisionHistory() {
  const r = useApi('/revisions/history');
  return <Page title="Revision History" note="Every completed revision, kept even when you schedule the question again."><Load of={r}>{list => !list.length
    ? <EmptyState title="No revisions completed yet" action={<Link className="btn" to="/planner">Open the planner</Link>}>Complete a scheduled revision and it will appear here.</EmptyState>
    : <ul className="panel divide-y divide-line">{list.map(q => <li key={q.question_id} className="grid gap-x-8 gap-y-3 p-4 lg:grid-cols-[1fr_1.2fr]">
      <div><QuestionTitle q={q} /><dl className="mt-2 grid w-fit grid-cols-[auto_auto] gap-x-4 text-sm">{[['First attempt', full(q.first_attempted_at)], ['First solved', full(q.first_solved_at)], ['Revisions', q.revisions.length], ['Latest outcome', OUTCOME[q.revisions[0].outcome]], ...(q.next_date ? [['Next revision', full(q.next_date)]] : [])].map(([l, v]) => <div key={l} className="contents"><dt className="text-mute">{l}</dt><dd>{v}</dd></div>)}</dl>
        {q.note && <p className="mt-2 text-sm whitespace-pre-wrap text-mute">{q.note}</p>}</div>
      <ol className="border-l border-line pl-4" aria-label={plural(q.revisions.length, 'revision')}>{q.revisions.map((h, i) => <li key={i} className="py-1 text-sm"><span className="mr-4 text-mute tabular-nums">{full(h.date)}</span>{OUTCOME[h.outcome]}{h.notes && <p className="text-mute">{h.notes}</p>}</li>)}</ol></li>)}</ul>}</Load></Page>;
}
