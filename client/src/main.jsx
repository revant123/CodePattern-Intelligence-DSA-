import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router';
import './index.css';
import { api } from './api.js';
import { EmptyState, Page, ToastProvider } from './components/ui.jsx';
import { Shell } from './components/shell.jsx';
import { Company, CompanyIndex, Patterns, Todo } from './pages/bank.jsx';
import { Planner, RevisionHistory } from './pages/planner.jsx';
import { Analytics, Dashboard } from './pages/progress.jsx';
import { Compare } from './pages/compare.jsx';
import { Readiness } from './pages/readiness.jsx';
import { Landing } from './pages/landing.jsx';
import { Forgot, Login, Profile, Reset, Signup } from './pages/account.jsx';

// After signing in, continue to the company page the visitor chose
function Continue() {
  const next = useSearchParams()[0].get('next') ?? '';
  return <Navigate to={/^\/companies\/[a-z0-9-]+$/.test(next) ? next : '/'} replace />;
}
const returning = () => { try { return localStorage.getItem('returning') === '1'; } catch { return false; } };

function App() {
  const [user, setUser] = useState(undefined), [slow, setSlow] = useState(false), { pathname } = useLocation();
  // Remembers only that this browser has logged in, to choose between the landing page and a loading screen
  useEffect(() => { if (user !== undefined) try { user ? localStorage.setItem('returning', '1') : localStorage.removeItem('returning'); } catch { /* only affects the first paint */ } }, [user]);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 4000); return () => clearTimeout(t); }, []);
  useEffect(() => {
    api('GET', '/auth/session').then(s => setUser(s.user), () => setUser(null));
    const end = () => setUser(null);
    addEventListener('session-ended', end); return () => removeEventListener('session-ended', end);
  }, []);
  if (user === undefined && (pathname !== '/' || returning())) return <p role="status" className="grid min-h-svh place-items-center p-4 text-center text-mute">{slow ? 'Waking the server. This can take up to a minute after a quiet spell.' : 'Loading'}</p>;
  return <Routes>
    <Route path="/reset" element={<Reset />} />
    {user ? <Route element={<Shell user={user} onLogout={() => setUser(null)} />}>
      <Route path="/" element={<Dashboard user={user} />} /><Route path="/todo" element={<Todo />} />
      <Route path="/patterns" element={<Patterns category="DSA" />} /><Route path="/patterns/sql" element={<Patterns category="SQL" />} />
      <Route path="/readiness" element={<Readiness />} /><Route path="/compare" element={<Compare />} /><Route path="/companies" element={<CompanyIndex />} /><Route path="/companies/:slug" element={<Company />} />
      <Route path="/planner" element={<Planner />} /><Route path="/history" element={<RevisionHistory />} />
      <Route path="/analytics" element={<Analytics />} /><Route path="/profile" element={<Profile onUser={setUser} />} />
      {['/login', '/signup', '/forgot'].map(p => <Route key={p} path={p} element={<Continue />} />)}
      <Route path="*" element={<Page title="Page not found"><EmptyState title="There is nothing at this address" action={<Link className="btn" to="/">Go to the dashboard</Link>} /></Page>} /></Route>
      : <><Route path="/" element={<Landing />} /><Route path="/signup" element={<Signup onUser={setUser} />} /><Route path="/forgot" element={<Forgot />} /><Route path="*" element={<Login onUser={setUser} />} /></>}</Routes>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><ToastProvider><App /></ToastProvider></BrowserRouter>);
