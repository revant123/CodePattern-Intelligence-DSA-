import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { useApi } from '../api.js';
import { dailyLine } from '../daily.js';
import { Snow } from '../components/snow.jsx';
import { Tornado } from '../components/tornado.jsx';
import { Combobox, DifficultyBadge, Load } from '../components/ui.jsx';

export const Logo = ({ className = 'size-7' }) => <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden><rect width="32" height="32" rx="8" className="fill-accent" /><path d="M9 22v-8M16 22V8M23 22v-5" className="stroke-bg" strokeWidth="4" strokeLinecap="round" /></svg>;
export const byslug = list => Object.fromEntries((list ?? []).map(c => [c.slug, c]));
const CHIPS = ['google', 'amazon', 'microsoft', 'meta', 'apple', 'goldman-sachs', 'uber', 'adobe'];
const TOUR = [
  ['patterns', 'Practise by pattern', 'Pick Arrays, Sliding Window or LEFT JOIN and start with the questions most companies list.'],
  ['todo', 'Keep one list', 'Add a question in one click, tick it when you solve it, and filter by company or pattern.'],
  ['planner', 'Revise on time', 'Drag hard questions onto a day. Record how each revision went, and try again if you need to.'],
];

function CompanyQuestions({ company }) {
  const r = useApi(`/showcase/${company.slug}`, { fixed: true }), ready = r.path === `/showcase/${company.slug}`;
  return <Load of={r} rows={5}>{list => <ol className={`divide-y divide-line transition-opacity ${ready ? '' : 'opacity-40'}`}>{list.length ? list.map(q => <li key={q.title} className="py-3">
    <div className="flex items-center justify-between gap-3"><span className="min-w-0 font-medium">{q.title}</span><DifficultyBadge value={q.difficulty} /></div>
    <div className="mt-2 flex items-center gap-3"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised"><div className="bar h-full rounded-full bg-accent" style={{ '--w': q.frequency + '%' }} /></div><span className="w-10 text-right text-sm text-mute tabular-nums">{q.frequency}</span></div></li>)
    : <li className="py-6 text-mute">The dataset has no all-time list for this company.</li>}</ol>}</Load>;
}

export function Landing() {
  const r = useApi('/showcase', { fixed: true }), [slug, setSlug] = useState('google'), [tab, setTab] = useState(0), words = useRef(), explore = useRef();
  const names = byslug(r.data?.companies), company = names[slug];
  useEffect(() => { document.title = 'CodePattern Intelligence: DSA and SQL interview prep by company'; }, []);
  const pick = s => { setSlug(s); explore.current.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  const max = r.data?.top[0].company_count;
  return <div className="overflow-x-clip">
    <header className="absolute inset-x-0 top-0 z-20"><div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8"><span className="flex items-center gap-2.5 font-semibold"><Logo /><span className="max-sm:sr-only">CodePattern Intelligence</span></span>
      <nav className="flex gap-2"><Snow /><Link className="btn border-transparent bg-transparent" to="/login">Log in</Link><Link className="btn" to="/signup">Sign up</Link></nav></div></header>
    <main>
      <section className="relative grid min-h-[min(100svh,60rem)] place-items-center border-b border-line">
        <Tornado names={names} onPick={pick} clear={words} />
        <div ref={words} className="pointer-events-none relative max-w-4xl px-4 py-24 text-center">
          <h1 className="text-[clamp(2.75rem,9vw,6.5rem)] leading-[1.02] font-bold tracking-tight text-balance">{dailyLine()}</h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-balance">Prepare for DSA and SQL interviews with the questions 470 companies are known to ask, sorted by pattern.</p>
          <div className="pointer-events-auto mx-auto mt-8 flex w-fit flex-wrap justify-center gap-3"><Link className="btn btn-main h-11 px-5 text-base" to="/signup">Start preparing<ArrowRight size={18} /></Link><button className="btn h-11 px-5 text-base" onClick={() => pick(slug)}>Explore companies</button></div>
          <p className="mt-8 text-sm text-mute">Drag the storm to spin it. Click a logo to see what that company asks. New words every day.</p></div>
      </section>

      <section aria-label="Quote" className="mx-auto max-w-7xl px-4 pt-20 sm:px-8"><figure className="panel relative grid overflow-hidden md:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="relative z-10 p-6 max-md:-mt-16 sm:p-10 lg:p-14"><blockquote className="space-y-4 text-2xl leading-snug font-semibold tracking-tight text-balance sm:text-3xl lg:text-4xl"><p>“I try various [strategies], and one of them is the right one.”</p><p className="text-accent">“I am no genius. I am simply good at it.”</p></blockquote>
          <figcaption className="mt-8"><p className="text-lg font-semibold">Gennady Korotkevich</p><p className="text-mute">ICPC World Finals champion, 2013 and 2015</p></figcaption></div>
        {/* Greyscale under a purple multiply layer turns the white wall purple, then the edge fades into the panel */}
        <div className="relative isolate max-md:order-first max-md:h-80"><img src="/korotkevich.webp" width="800" height="1000" loading="lazy" alt="Gennady Korotkevich in front of a whiteboard covered in code" className="absolute inset-0 size-full object-cover object-[50%_25%] grayscale" />
          <div aria-hidden className="absolute inset-0 bg-[#6f61e6] mix-blend-multiply" /><div aria-hidden className="absolute inset-0 bg-linear-to-t from-panel to-transparent to-45% md:bg-linear-to-r md:to-60%" /></div></figure></section>

      <section ref={explore} className="mx-auto grid max-w-7xl scroll-mt-4 gap-x-16 gap-y-8 px-4 py-20 sm:px-8 lg:grid-cols-2">
        <div><h2 className="text-3xl font-semibold tracking-tight text-balance">See what a company asks before it asks you</h2><p className="mt-3 max-w-lg text-mute">Every score comes from that company's own list. 100 means it appears most often there.</p>
          <Combobox label="Search 470 companies" className="mt-6 max-w-md" value={company?.name} items={(r.data?.companies ?? []).map(c => ({ key: c.slug, label: c.name, hint: c.questions }))} message={r.data ? 'No company has that name' : 'Loading companies'} onPick={i => setSlug(i.key)} />
          <div className="mt-4 flex max-w-lg flex-wrap gap-2">{CHIPS.filter(s => names[s]).map(s => <button key={s} aria-pressed={s === slug} onClick={() => setSlug(s)} className={`tab border ${s === slug ? 'tab-on border-accent' : 'border-line'}`}>{names[s].name}</button>)}</div></div>
        <div className="panel p-5 sm:p-6" aria-live="polite"><Load of={r} rows={6}>{() => <><div className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-xl font-semibold">{company.name}</h3><span className="text-mute">{company.questions} questions</span></div>
          <CompanyQuestions company={company} /><Link className="btn btn-main mt-4 w-full" to={`/signup?next=/companies/${slug}`}>Practise {company.name} questions</Link></>}</Load></div></section>

      <section className="border-y border-line bg-side"><div className="mx-auto max-w-7xl px-4 py-20 sm:px-8"><h2 className="text-3xl font-semibold tracking-tight text-balance">Start with what the most companies share</h2><p className="mt-3 text-mute">Companies listing each question, out of 470.</p>
        <div className="mt-8"><Load of={r} rows={8}>{({ top }) => <ol className="space-y-3">{top.map(q => <li key={q.title} className="grid items-center gap-x-6 gap-y-1 sm:grid-cols-[20rem_1fr]"><span className="font-medium">{q.title}</span>
          <span className="flex items-center gap-3"><span className="h-6 flex-1"><span className="bar block h-full rounded-r bg-accent" style={{ '--w': `${100 * q.company_count / max}%` }} /></span><span className="w-10 text-right font-medium tabular-nums">{q.company_count}</span></span></li>)}</ol>}</Load></div></div></section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8"><h2 className="text-3xl font-semibold tracking-tight text-balance">Turn a long list into a daily habit</h2>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[20rem_1fr]"><div className="grid gap-2" role="group" aria-label="Product tour">{TOUR.map(([k, t, d], i) => <button key={k} aria-pressed={i === tab} onClick={() => setTab(i)} className={`rounded-xl border p-4 text-left transition-colors ${i === tab ? 'border-accent bg-panel' : 'border-transparent hover:bg-panel'}`}><span className="block font-semibold">{t}</span><span className="mt-1 block text-mute">{d}</span></button>)}</div>
          <img key={tab} src={`/tour-${TOUR[tab][0]}.webp`} width="1440" height="900" loading="lazy" alt={`${TOUR[tab][1]}: a screenshot of the app with sample data`} className="h-auto w-full animate-pop rounded-xl border border-line" /></div>
        <div className="mt-20 text-center"><p className="text-2xl font-semibold tracking-tight">Your first question is one click away.</p><Link className="btn btn-main mt-5 h-11 px-5 text-base" to="/signup">Start preparing<ArrowRight size={18} /></Link></div></section>
    </main>
    <Credit /></div>;
}
// The photo's licence requires its credit on the page that shows it
export const Credit = () => <footer className="border-t border-line"><div className="mx-auto max-w-7xl space-y-1 px-4 py-6 sm:px-8"><p>© {new Date().getFullYear()} Revant Shukla. Made and owned by Revant Shukla.</p>
  <p className="max-w-4xl text-[13px] text-mute">Company names and logos belong to their owners, who are not connected with this site. Question data is a <a className="link" href="https://github.com/liquidslr/leetcode-company-wise-problems">public dataset</a> from 1 June 2025, not live interview data.{' '}<a className="link" href="https://commons.wikimedia.org/wiki/File:Korotkevich_ITMO.jpg">Photo of Gennady Korotkevich</a> by ITMO University, <a className="link" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, cropped and tinted.</p></div></footer>;
