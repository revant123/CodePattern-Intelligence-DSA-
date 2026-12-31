import { useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { BookCheck, CircleCheck, Flame, Layers, ListTodo, RotateCcw, Trophy } from 'lucide-react';
import { useApi } from '../api.js';
import { day, EmptyState, LEVEL, Load, LoadingSkeleton, localToday, Page, plural, ProgressBar, Section, StatCard } from '../components/ui.jsx';
import { dailyLine } from '../daily.js';
import { byslug } from './landing.jsx';
import { Tornado } from '../components/tornado.jsx';
import { LEVEL_TONE as TONE, PatternCompletion, Recommended, TopCompanies } from '../components/coverage.jsx';
import { YearCalendar } from '../components/calendar.jsx';
import { LeetCodeCard } from '../components/leetcode.jsx';
import { RevisionList } from '../components/revision.jsx';

const percent = v => v === null ? 'None due' : v + '%';
const Difficulty = ({ s }) => <Section title="Difficulty" note="Solved, out of the questions you added or started"><div className="space-y-4">{s.difficulty.map(d => <ProgressBar key={d.difficulty} label={LEVEL[d.difficulty]} value={d.completed} total={d.total} tone={TONE[d.difficulty]} />)}</div></Section>;

function Activity({ title, note, days, action }) {
  const max = Math.max(1, ...days.map(d => d.n)), week = days.length === 7;
  return <Section title={title} note={note} action={action}><ol className="flex h-36 items-stretch gap-1 border-b border-line pt-6">{days.map(d => <li key={d.date} className="flex flex-1 items-end justify-center" tabIndex={0} data-tip={`${day(d.date)}: ${d.n}`} aria-label={`${day(d.date)}: ${plural(d.n, 'question')}`}>
      <span className="relative w-full max-w-7 rounded-t bg-accent transition-[height] duration-500 starting:h-0" style={{ height: `${100 * d.n / max}%` }}>{week && d.n > 0 && <span className="absolute inset-x-0 -top-6 text-center text-sm tabular-nums">{d.n}</span>}</span></li>)}</ol>
    <div aria-hidden className="mt-1.5 flex text-[13px] text-mute">{week ? days.map(d => <span key={d.date} className="flex-1 text-center">{day(d.date, { weekday: 'short' })}</span>) : [0, 7, 14, 21].map(i => <span key={i} className="flex-1">{day(days[i].date)}</span>)}</div></Section>;
}

export function Dashboard({ user }) {
  const stats = useApi('/stats'), revisions = useApi('/revisions'), companies = useApi('/companies', { fixed: true }), go = useNavigate(), words = useRef();
  return <Page title="Dashboard">
    <section aria-label="Words for today" className="panel relative mb-6 grid h-64 place-items-center overflow-hidden sm:h-72"><Tornado copies={3} names={byslug(companies.data)} clear={words} onPick={s => go(`/companies/${s}`)} />
      <div ref={words} className="pointer-events-none relative px-6 text-center"><p className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">{dailyLine()}</p><p className="mt-3 text-sm text-mute">Click a logo to open that company</p></div></section><Load of={stats}>{s => { const tracked = s.difficulty.reduce((a, d) => a + d.total, 0); return <>
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-2xl font-semibold tracking-tight">Welcome back, {user.name.split(' ')[0]}</p>
      <p className="text-mute">{day(localToday(), { weekday: 'long', day: 'numeric', month: 'long' })}. {tracked ? `You have solved ${s.completed} of the ${plural(tracked, 'question')} you are tracking.` : 'Add your first question to get started.'}</p></div>
      <div className="flex flex-wrap gap-2"><Link className="btn" to="/planner">Plan revisions</Link><Link className="btn btn-main" to="/patterns">Find questions</Link></div></div>
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <StatCard to="/patterns?status=done" icon={CircleCheck} tone="text-good" label="Solved" value={s.completed} detail={`${s.mastered} mastered`} /><StatCard to="/todo" icon={Layers} label="Pending" value={s.pending} detail={`${s.attempted} attempted`} />
      <StatCard to="/planner" icon={RotateCcw} tone="text-warn" label="Revision due" value={s.revisions_due} detail={`${s.needs_revision} marked needs revision`} /><StatCard to="/todo" icon={ListTodo} label="To-do list" value={s.in_list} detail="Questions you added" />
      <StatCard to="/analytics" icon={Flame} tone="text-accent" label="Current streak" value={plural(s.streak, 'day')} detail={s.streak ? 'Keep it going today' : 'Practise today to start one'} /></div>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0 space-y-6"><PatternCompletion compact /><Recommended /><Load of={revisions}>{({ pending, today }) => { const due = pending.filter(r => r.date === today), late = pending.filter(r => r.date < today), next = pending.filter(r => r.date > today); return <>
        <section><h2 className="mb-2.5">Today's tasks</h2>{due.length ? <RevisionList items={due} today={today} /> : <EmptyState title="Nothing scheduled for today" action={<Link className="btn" to="/todo">Open to-do list</Link>}>Schedule any question for today with its calendar button.</EmptyState>}</section>
        {late.length > 0 && <section><h2 className="mb-2.5">Overdue</h2><RevisionList items={late} today={today} /></section>}
        <section><div className="mb-2.5 flex items-center justify-between"><h2>Upcoming revisions</h2>{next.length > 5 && <Link className="link text-sm" to="/planner">See all {next.length}</Link>}</div>{next.length ? <RevisionList items={next.slice(0, 5)} today={today} /> : <p className="text-mute">Nothing coming up.</p>}</section></>; }}</Load></div>
      <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-1"><TopCompanies /><LeetCodeCard /><Activity title="Weekly progress" note="Questions practised this week" days={s.activity.slice(-7)} />
        <Difficulty s={s} /></div></div></>; }}</Load></Page>;
}

export function Analytics() {
  const stats = useApi('/stats');
  return <Page title="Progress Analytics"><Load of={stats}>{s => { const tracked = s.difficulty.reduce((a, d) => a + d.total, 0); return <>
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5"><StatCard icon={CircleCheck} tone="text-good" label="Completed" value={s.completed} detail={tracked ? `${Math.round(100 * s.completed / tracked)}% of ${tracked} tracked` : 'None tracked yet'} />
      <StatCard icon={BookCheck} label="Ever attempted" value={s.ever_attempted} detail={`${s.pending} pending`} /><StatCard icon={Trophy} tone="text-accent" label="Mastered" value={s.mastered} /><StatCard icon={Flame} tone="text-accent" label="Current streak" value={plural(s.streak, 'day')} /><StatCard icon={RotateCcw} label="Revisions done" value={s.revisions_done} /></div>
    {s.year && <div className="mb-6"><YearCalendar year={s.year} /></div>}
    <div className="grid items-start gap-6 lg:grid-cols-2"><Activity title="Weekly consistency" note="Questions practised each day, over the last four weeks" days={s.activity} />
      <div className="space-y-6"><Difficulty s={s} /><Section title="Revision completion" note="Completed, out of all revisions completed or due so far"><ProgressBar label="Revisions" value={s.revision_pct ?? 0} total={100} detail={percent(s.revision_pct)} tone="bg-good" /></Section></div></div>
    <div className="mt-6"><PatternCompletion /></div></>; }}</Load></Page>;
}
