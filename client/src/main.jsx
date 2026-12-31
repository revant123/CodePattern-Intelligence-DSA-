import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router';
import './index.css';
import { api } from './api.js';
import { EmptyState, Page, ToastProvider } from './components/ui.jsx';
import { Shell } from './components/shell.jsx';
import { Company, CompanyIndex, Patterns, Todo } from './pages/bank.jsx';
import { Planner, RevisionHistory } from './pages/planner.jsx';
import { Analytics, Dashboard } from './pages/progress.jsx';
import { Forgot, Login, Profile, Reset, Signup } from './pages/account.jsx';

function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => {
    api('GET', '/auth/session').then(s => setUser(s.user), () => setUser(null));
    const end = () => setUser(null);
    addEventListener('session-ended', end); return () => removeEventListener('session-ended', end);
  }, []);
  if (user === undefined) return <p role="status" className="grid min-h-svh place-items-center text-mute">Loading</p>;
  return <Routes>
    <Route path="/reset" element={<Reset />} />
    {user ? <Route element={<Shell user={user} onLogout={() => setUser(null)} />}>
      <Route path="/" element={<Dashboard user={user} />} /><Route path="/todo" element={<Todo />} />
      <Route path="/patterns" element={<Patterns category="DSA" />} /><Route path="/patterns/sql" element={<Patterns category="SQL" />} />
      <Route path="/companies" element={<CompanyIndex />} /><Route path="/companies/:slug" element={<Company />} />
      <Route path="/planner" element={<Planner />} /><Route path="/history" element={<RevisionHistory />} />
      <Route path="/analytics" element={<Analytics />} /><Route path="/profile" element={<Profile onUser={setUser} />} />
      {['/login', '/signup', '/forgot'].map(p => <Route key={p} path={p} element={<Navigate to="/" replace />} />)}
      <Route path="*" element={<Page title="Page not found"><EmptyState title="There is nothing at this address" action={<Link className="btn" to="/">Go to the dashboard</Link>} /></Page>} /></Route>
      : <><Route path="/signup" element={<Signup onUser={setUser} />} /><Route path="/forgot" element={<Forgot />} /><Route path="*" element={<Login onUser={setUser} />} /></>}</Routes>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><ToastProvider><App /></ToastProvider></BrowserRouter>);
