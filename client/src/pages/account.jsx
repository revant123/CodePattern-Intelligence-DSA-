import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { api, useApi } from '../api.js';
import { Tornado } from '../components/tornado.jsx';
import { ConnectedAccounts } from '../components/leetcode.jsx';
import { Logo } from './landing.jsx';
import { full, Label, Load, Page, plural, useAction, useToast } from '../components/ui.jsx';

function Form({ title, note, fields, button, onSubmit, children }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), wide = matchMedia('(min-width: 64rem)').matches;
  const submit = async e => {
    e.preventDefault(); setBusy(true); setError('');
    try { await onSubmit(Object.fromEntries(new FormData(e.currentTarget))); } catch (x) { setError(x.message); }
    setBusy(false);
  };
  return <div className="grid min-h-svh lg:grid-cols-2"><main className="grid place-items-center p-4"><div className="w-full max-w-sm">
    <Link to="/" className="mb-8 flex w-fit items-center gap-2.5 font-semibold"><Logo />CodePattern Intelligence</Link><h1>{title}</h1>{note && <p className="mt-1 text-mute">{note}</p>}
    <form onSubmit={submit} className="mt-6 space-y-4">{fields.map(({ label, ...f }) => <Label key={f.name} text={label}><input className="field" required {...f} /></Label>)}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <button className="btn btn-main h-10 w-full" disabled={busy}>{busy ? 'Please wait' : button}</button></form>
    <div className="mt-5 space-y-2 text-sm text-mute">{children}</div></div></main>
    {wide && <aside className="relative overflow-hidden border-l border-line bg-side"><Tornado /></aside>}</div>;
}
const EMAIL = { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' };
const NEW = { name: 'password', label: 'Password (at least 8 characters)', type: 'password', minLength: 8, maxLength: 200, autoComplete: 'new-password' };

export const Login = ({ onUser }) => <Form title="Log in" button="Log in" fields={[EMAIL, { ...NEW, label: 'Password', minLength: undefined, autoComplete: 'current-password' }]}
  onSubmit={async f => onUser(await api('POST', '/auth/login', f))}>
  <p><Link className="link" to="/forgot">Forgot your password?</Link></p><p>New here? <Link className="link" to={'/signup' + location.search}>Create an account</Link></p></Form>;
export const Signup = ({ onUser }) => <Form title="Create your account" note="Track DSA and SQL practice by pattern and company." button="Create account"
  fields={[{ name: 'name', label: 'Name', maxLength: 80, autoComplete: 'name' }, EMAIL, NEW]} onSubmit={async f => onUser(await api('POST', '/auth/signup', f))}>
  <p>Already have an account? <Link className="link" to={'/login' + location.search}>Log in</Link></p></Form>;
export function Forgot() {
  const [sent, setSent] = useState(false);
  return <Form title="Reset your password" note={sent ? 'If that email has an account, a reset link is on its way. It works for one hour.' : 'Enter your email to get a reset link.'} button={sent ? 'Send again' : 'Send reset link'}
    fields={[EMAIL]} onSubmit={async f => { await api('POST', '/auth/forgot', f); setSent(true); }}><p><Link className="link" to="/login">Back to log in</Link></p></Form>;
}
export function Reset() {
  const [params] = useSearchParams(), go = useNavigate(), toast = useToast();
  return <Form title="Choose a new password" note="You will be logged out on every device." button="Save new password" fields={[NEW]}
    onSubmit={async f => { await api('POST', '/auth/reset', { ...f, token: params.get('token') }); toast('Password changed. Log in with the new one.'); go('/login'); }}>
    <p><Link className="link" to="/forgot">Request a new link</Link></p></Form>;
}

export function Profile({ onUser }) {
  const r = useApi('/auth/me'), act = useAction();
  const save = async e => { e.preventDefault(); const name = new FormData(e.currentTarget).get('name').trim(); if (await act('PATCH', '/auth/me', { name }, 'Name saved')) onUser(u => ({ ...u, name })); };
  const change = async e => { e.preventDefault(); const form = e.currentTarget; if (await act('POST', '/auth/me/password', Object.fromEntries(new FormData(form)), 'Password changed')) form.reset(); };
  return <Page title="My Profile"><Load of={r}>{u => <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
    <form className="panel space-y-4 p-5" onSubmit={save}><h2>Details</h2><Label text="Name"><input className="field" name="name" required maxLength={80} defaultValue={u.name} autoComplete="name" /></Label>
      <p className="text-sm text-mute">{u.email}<br />Member since {full(u.created_at)}</p><button className="btn btn-main">Save name</button></form>
    <form className="panel space-y-4 p-5" onSubmit={change}><h2>Password</h2><Label text="Current password"><input className="field" name="current" type="password" required autoComplete="current-password" /></Label>
      <Label text="New password (at least 8 characters)"><input className="field" name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" /></Label><button className="btn btn-main">Change password</button></form>
    <section className="panel space-y-3 p-5"><h2>Sessions</h2><p className="text-sm text-mute">You are logged in on {plural(u.sessions, 'browser')}, including this one.</p>
      <button className="btn" disabled={u.sessions < 2} onClick={() => act('POST', '/auth/me/sign-out-others', undefined, 'Other sessions ended')}>Log out everywhere else</button></section>
    <ConnectedAccounts /></div>}</Load></Page>;
}
