import { useState } from 'react';
import { Link } from 'react-router';
import { CircleAlert, CircleCheck, RefreshCw } from 'lucide-react';
import { api, useApi } from '../api.js';
import { ConfirmationDialog, day, Label, Load, plural, Section, STATUS, useAction, useToast } from './ui.jsx';
import { useOverlay } from './overlay.jsx';

const when = d => day(d, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const done = r => r.solved ? `${plural(r.solved, 'question')} marked solved` : 'Up to date. Nothing new to mark';

function Connect() {
  const toast = useToast(), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const submit = async e => { e.preventDefault(); const username = new FormData(e.currentTarget).get('username'); setBusy(true); setError(''); try { toast(`Connected. ${done(await api('PUT', '/leetcode', { username }))}`); } catch (x) { setError(x.message); setBusy(false); } };
  return <form onSubmit={submit} className="space-y-3"><Label text="LeetCode username"><input className="field" name="username" required maxLength={100} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="leetcode-help" /></Label>
    <p id="leetcode-help" className="text-sm text-mute">Only your public profile is read. Never enter your LeetCode password here.</p>
    {error && <p role="alert" className="text-sm text-bad">{error}</p>}<button className="btn btn-main" disabled={busy}>{busy ? 'Checking the profile' : 'Connect'}</button></form>;
}
function Account({ a, reload, children }) {
  const toast = useToast(), [busy, setBusy] = useState(false), ok = a.status === 'connected';
  const sync = async () => { setBusy(true); try { toast(done(await api('POST', '/leetcode/sync'))); } catch (e) { toast(e.message, true); reload(); } setBusy(false); };
  return <><div className="flex flex-wrap items-center justify-between gap-2"><a className="font-medium hover:text-accent" href={`https://leetcode.com/u/${a.username}/`} target="_blank" rel="noreferrer">{a.username}</a>
      <span className={`badge ${ok ? 'bg-good/10 text-good' : 'bg-bad/10 text-bad'}`}>{ok ? <CircleCheck size={14} /> : <CircleAlert size={14} />}{ok ? 'Connected' : 'Last sync failed'}</span></div>
    {!ok && <p className="mt-1 text-sm text-mute">{a.error}</p>}
    <dl className="mt-4 grid grid-cols-4 gap-2 text-center">{[['All', 'Solved'], ['Easy', 'Easy'], ['Medium', 'Medium'], ['Hard', 'Hard']].map(([k, l]) => <div key={k} className="rounded-lg bg-raised px-1 py-2"><dd className="text-lg font-semibold tabular-nums">{a.solved[k] ?? 0}</dd><dt className="text-[13px] text-mute">{l}</dt></div>)}</dl>
    <p className="mt-3 text-sm text-mute">Totals from LeetCode. Last synced {a.last_synced_at ? when(a.last_synced_at) : 'never'}.</p>
    <div className="mt-3 flex flex-wrap gap-2"><button className="btn" disabled={busy} onClick={sync}><RefreshCw size={15} className={busy ? 'animate-spin' : ''} />{busy ? 'Syncing' : 'Sync now'}</button>{children}</div></>;
}
export function LeetCodeCard() {
  const r = useApi('/leetcode');
  return <Section title="LeetCode account" action={<Link className="link shrink-0 text-sm" to="/profile">Manage</Link>}><Load of={r} rows={2}>{({ account }) => account ? <Account a={account} reload={r.reload} /> : <Connect />}</Load></Section>;
}

function Import() {
  const toast = useToast(), [text, setText] = useState(''), [busy, setBusy] = useState(false), [result, setResult] = useState(null), [error, setError] = useState('');
  const send = async e => { e.preventDefault(); setBusy(true); setError(''); setResult(null); try { const x = await api('POST', '/leetcode/import', { text }); setResult(x); setText(''); toast(done(x)); } catch (x) { setError(x.message); } setBusy(false); };
  return <form onSubmit={send} className="space-y-3"><h3 className="font-semibold">Import solved questions</h3>
    <p className="text-sm text-mute">Choose a CSV or paste a list, one question per line: a LeetCode link or the exact title. Every row counts as solved, unless the file has a Status column. Then only rows marked Accepted or Solved count.</p>
    <Label text="CSV or text file"><input type="file" accept=".csv,.txt,text/csv,text/plain" className="field py-1.5 file:mr-3 file:rounded file:border-0 file:bg-raised file:px-2 file:text-sm file:text-ink" onChange={async e => { const f = e.target.files[0]; if (!f) return; if (f.size > 9e5) { setError('Choose a file smaller than 900 KB.'); return; } setError(''); setText(await f.text()); }} /></Label>
    <Label text="Questions"><textarea className="field font-mono text-sm" rows={5} required value={text} onChange={e => setText(e.target.value)} placeholder={'Two Sum\nhttps://leetcode.com/problems/lru-cache/'} /></Label>
    {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    {result && <p role="status" className="text-sm">{plural(result.matched, 'question')} matched, {result.solved} newly marked solved.{result.unknown > 0 && ` ${plural(result.unknown, 'row')} not in the question bank, for example: ${result.examples.join('; ')}.`}</p>}
    <button className="btn btn-main" disabled={busy || !text.trim()}>{busy ? 'Importing' : 'Mark as solved'}</button></form>;
}
export function ConnectedAccounts() {
  const r = useApi('/leetcode'), act = useAction(), o = useOverlay(), [ask, setAsk] = useState(false);
  return <section id="leetcode" className="panel p-5 lg:col-span-2"><h2 className="mb-4">Connected accounts</h2><Load of={r} rows={3}>{({ account, recent, sources }) => { const here = sources.manual + sources.leetcode + sources.import; return <div className="grid gap-8 lg:grid-cols-2">
    <div className="space-y-6"><div><h3 className="mb-3 font-semibold">LeetCode</h3>{account ? <Account a={account} reload={r.reload}><button className="btn" onClick={() => setAsk(true)}>Disconnect</button></Account> : <Connect />}</div>
      <div><h3 className="mb-1 font-semibold">Completed questions here: {here}</h3><p className="text-sm text-mute">{sources.leetcode} verified by LeetCode sync, {sources.import} from an imported list, {sources.manual} marked by hand.</p>
        <p className="mt-2 text-sm text-mute">LeetCode only shows the last 20 accepted answers of a public profile. Sync at least once every 20 questions, and import a list for older ones. A sync never lowers a status you set.</p></div></div>
    <Import />
    {account && <div className="lg:col-span-2"><h3 className="mb-1 font-semibold">Recent accepted submissions</h3>{recent.length ? <ul className="divide-y divide-line">{recent.map(s => <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
        {s.question_id ? <button className="text-left font-medium hover:text-accent" onClick={() => o.question(s.question_id, s.title)}>{s.title}</button> : <a className="font-medium hover:text-accent" href={`https://leetcode.com/problems/${s.slug}/`} target="_blank" rel="noreferrer">{s.slug}</a>}
        <span className="text-sm text-mute">{when(s.submitted_at)}, {s.question_id ? STATUS[s.status ?? 'not_started'].toLowerCase() : 'not in the question bank'}</span></li>)}</ul> : <p className="text-sm text-mute">This profile shows no recent accepted submissions. Import a list instead.</p>}</div>}
    {ask && <ConfirmationDialog title="Disconnect LeetCode?" text="Questions already marked solved stay solved. You can connect again at any time." button="Disconnect" onClose={() => setAsk(false)} onConfirm={() => act('DELETE', '/leetcode', undefined, 'LeetCode disconnected')} />}</div>; }}</Load></section>;
}
