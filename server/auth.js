import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { one, rows, tx } from './db.js';
import { bad, text } from './util.js';

const derive = promisify(scrypt), OPTS = { N: 16384, r: 8, p: 5 };
const hash = async (pw, salt = randomBytes(16)) => `${salt.toString('hex')}:${(await derive(pw, salt, 64, OPTS)).toString('hex')}`;
async function matches(pw, stored) {
  const [salt, key] = stored.split(':').map(h => Buffer.from(h, 'hex'));
  return timingSafeEqual(await derive(pw, salt, 64, OPTS), key);
}
const DUMMY = await hash('unused'); // same work for unknown emails, so timing does not reveal accounts
const sha = t => createHash('sha256').update(t).digest('hex');

const prod = process.env.NODE_ENV === 'production';
const DAYS = 30, COOKIE = 'cpi_session';
const cookie = { httpOnly: true, sameSite: 'lax', secure: prod, path: '/' };
const readToken = req => req.headers.cookie?.match(/(?:^|;\s*)cpi_session=([\w-]+)/)?.[1];
async function startSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  await rows('DELETE FROM sessions WHERE expires_at < now()');
  await rows(`INSERT INTO sessions VALUES ($1, $2, now() + make_interval(days => $3))`, [sha(token), userId, DAYS]);
  res.cookie(COOKIE, token, { ...cookie, maxAge: DAYS * 864e5 });
}

// shortcut: counts live in this process, move them to PostgreSQL when running more than one server
const attempts = new Map();
export function limit(key, max) {
  const now = Date.now();
  if (attempts.size > 10000) for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  let a = attempts.get(key);
  if (!a || a.until < now) attempts.set(key, a = { n: 0, until: now + 15 * 60e3 });
  if (++a.n > max) bad('Too many attempts. Try again in 15 minutes.', 429);
}

const email = v => {
  const e = text(v, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) bad('Enter a valid email address.');
  return e;
};
const password = v => typeof v === 'string' && v.length >= 8 && v.length <= 200 ? v : bad('Use a password of 8 to 200 characters.');
const profile = u => ({ id: u.id, name: u.name, email: u.email, created_at: u.created_at });

async function sendReset(to, link) {
  if (!process.env.RESEND_API_KEY) {
    if (prod) throw new Error('RESEND_API_KEY is not set, so the reset email was not sent');
    return console.log(`Password reset link (development): ${link}`);
  }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject: 'Reset your CodePattern Intelligence password',
      text: `Open this link within one hour to choose a new password:\n\n${link}\n\nIf you did not ask for this, ignore this email.` }),
  });
  if (!r.ok) throw new Error(`Email provider answered ${r.status}`);
}

async function sessionUser(req) {
  const token = readToken(req);
  return token && await one('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()', [sha(token)]);
}
export async function requireUser(req, res, next) {
  req.user = await sessionUser(req);
  if (!req.user) bad('Please log in.', 401);
  next();
}

export const auth = Router();
auth.post('/signup', async (req, res) => {
  const name = text(req.body.name, 'Name', 80), mail = email(req.body.email), pw = password(req.body.password);
  const u = await one('INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING *', [name, mail, await hash(pw)]);
  if (!u) bad('An account with this email already exists. Log in instead.', 409);
  await startSession(res, u.id);
  res.status(201).json(profile(u));
});
auth.post('/login', async (req, res) => {
  const mail = email(req.body.email), pw = String(req.body.password ?? '').slice(0, 200);
  limit('login:' + mail, 10);
  const u = await one('SELECT * FROM users WHERE email = $1', [mail]);
  if (!await matches(pw, u?.password_hash ?? DUMMY) || !u) bad('Email or password is incorrect.', 401);
  attempts.delete('login:' + mail);
  await startSession(res, u.id);
  res.json(profile(u));
});
// Answers 200 for visitors too, so a first visit is not an error
auth.get('/session', async (req, res) => { const u = await sessionUser(req); res.json({ user: u ? profile(u) : null }); });
auth.post('/logout', async (req, res) => {
  const token = readToken(req);
  if (token) await rows('DELETE FROM sessions WHERE token_hash = $1', [sha(token)]);
  res.clearCookie(COOKIE, cookie).json({ ok: true });
});
auth.post('/forgot', async (req, res) => {
  const mail = email(req.body.email);
  limit('forgot:' + mail, 5);
  res.json({ ok: true }); // same answer, at once, whether or not the account exists
  try {
    const u = await one('SELECT id FROM users WHERE email = $1', [mail]);
    if (!u) return;
    const token = randomBytes(32).toString('base64url');
    await rows(`INSERT INTO password_resets VALUES ($1, $2, now() + interval '1 hour')`, [sha(token), u.id]);
    await sendReset(mail, `${process.env.APP_URL}/reset?token=${token}`);
  } catch (e) { console.error('Password reset failed:', e.message); }
});
auth.post('/reset', async (req, res) => {
  const token = text(req.body.token, 'Reset token', 100), pw = await hash(password(req.body.password));
  await tx(async c => {
    const { rows: [r] } = await c.query('DELETE FROM password_resets WHERE token_hash = $1 AND expires_at > now() RETURNING user_id', [sha(token)]);
    if (!r) bad('This reset link has expired or was already used. Request a new one.');
    await c.query('UPDATE users SET password_hash = $2 WHERE id = $1', [r.user_id, pw]);
    await c.query('DELETE FROM password_resets WHERE user_id = $1', [r.user_id]);
    await c.query('DELETE FROM sessions WHERE user_id = $1', [r.user_id]);
  });
  res.json({ ok: true });
});

auth.use('/me', requireUser);
const others = req => rows('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [req.user.id, sha(readToken(req))]);
auth.get('/me', async (req, res) => {
  const s = await one('SELECT count(*)::int n FROM sessions WHERE user_id = $1 AND expires_at > now()', [req.user.id]);
  res.json({ ...profile(req.user), sessions: s.n });
});
auth.patch('/me', async (req, res) => {
  res.json(profile(await one('UPDATE users SET name = $2 WHERE id = $1 RETURNING *', [req.user.id, text(req.body.name, 'Name', 80)])));
});
auth.post('/me/password', async (req, res) => {
  limit('change:' + req.user.id, 10);
  if (!await matches(String(req.body.current ?? '').slice(0, 200), req.user.password_hash)) bad('Current password is incorrect.');
  await rows('UPDATE users SET password_hash = $2 WHERE id = $1', [req.user.id, await hash(password(req.body.password))]);
  await others(req);
  res.json({ ok: true });
});
auth.post('/me/sign-out-others', async (req, res) => { await others(req); res.json({ ok: true }); });
