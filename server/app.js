import express from 'express';
import { imports, leetcode } from './leetcode.js';
import { readiness } from './readiness.js';
import { auth, requireUser } from './auth.js';
import { bank, showcase } from './bank.js';
import { planner } from './planner.js';
import { one } from './db.js';

export const app = express();
app.disable('x-powered-by');
// JSON bodies only, SameSite=Lax cookies and no CORS headers: other sites cannot act for a logged-in user
app.use('/api/leetcode/import', requireUser, express.json({ limit: '1mb' }), imports);
app.use(express.json({ limit: '50kb' }), (req, res, next) => { req.body ??= {}; res.set('Cache-Control', 'no-store'); next(); });
app.get('/api/health', async (req, res) => { await one('SELECT 1'); res.json({ ok: true }); });
app.use('/api/auth', auth);
app.use('/api/showcase', showcase);
app.use('/api', requireUser, bank, planner, readiness, leetcode, (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, req, res, next) => {
  const status = err.status ?? 500;
  if (status >= 500) console.error(req.method, req.path, err);
  res.status(status).json({ error: err.expose ? err.message : 'Something went wrong on our side. Try again.' });
});
