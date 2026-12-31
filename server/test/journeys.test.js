// Runs against DATABASE_URL with the dataset imported. Creates its own users and deletes them.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../app.js';
import { pool, rows } from '../db.js';
import { streak } from '../planner.js';
import { addDays, monday } from '../util.js';

const tag = Date.now(), mail = n => `${n}-${tag}@example.test`;
let server, base;
before(async () => { server = app.listen(0); await new Promise(r => server.once('listening', r)); base = `http://127.0.0.1:${server.address().port}/api`; });
after(async () => { await rows('DELETE FROM users WHERE email LIKE $1', [`%-${tag}@example.test`]); server.close(); await pool.end(); });

function client() {
  let cookie = '';
  return async (method, path, body, expected = 200) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', 'X-Timezone': 'Asia/Kolkata', cookie }, body: body && JSON.stringify(body) });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const data = await r.json();
    assert.equal(r.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
    return data;
  };
}
async function signup(name) {
  const c = client();
  await c('POST', '/auth/signup', { name, email: mail(name), password: 'correct horse' }, 201);
  return c;
}
const enc = encodeURIComponent;

test('dataset: counts match the source', async () => {
  const c = await signup('data');
  const { items } = await c('GET', '/questions?category=DSA');
  assert.deepEqual(items.slice(0, 5).map(q => [q.title, q.company_count]), [['Two Sum', 110], ['LRU Cache', 104], ['Merge Intervals', 98], ['Valid Parentheses', 90], ['Longest Substring Without Repeating Characters', 87]]);
  const companies = await c('GET', `/questions/${items[0].id}/companies`);
  assert.equal(companies.filter(x => x.in_all).length, 110);
  assert.equal((await c('GET', '/companies')).length, 470);
  const [n] = await rows('SELECT count(*)::int n FROM questions');
  assert.equal(n.n, 3393);
});

test('showcase is public and holds dataset facts only', async () => {
  const visitor = client(), s = await visitor('GET', '/showcase');
  assert.equal(s.companies.length, 470);
  assert.deepEqual(s.top[0], { title: 'Two Sum', difficulty: 'EASY', company_count: 110 });
  assert.equal((await visitor('GET', '/showcase/amazon')).length, 5);
  assert.deepEqual(await visitor('GET', '/showcase/nobody'), []);
  await visitor('GET', '/questions', undefined, 401);
});

test('journey A: Arrays, companies, to-do, solved', async () => {
  const c = await signup('a');
  const { items: [q] } = await c('GET', '/questions?category=DSA&topic=Arrays');
  assert.ok((await c('GET', `/questions/${q.id}/companies`)).length >= q.company_count);
  await c('PUT', `/questions/${q.id}/list`); await c('PUT', `/questions/${q.id}/list`);
  await c('PUT', `/questions/${q.id}/status`, { status: 'solved' });
  await c('PUT', `/questions/${q.id}/status`, { status: 'solved' });
  const list = await c('GET', '/questions?list=1&sort=added');
  assert.equal(list.total, 1); assert.equal(list.items[0].status, 'solved');
  const s = await c('GET', '/stats');
  assert.deepEqual([s.completed, s.pending, s.streak, s.activity.reduce((a, d) => a + d.n, 0)], [1, 0, 1, 1]);
  await c('DELETE', `/questions/${q.id}/list`);
  assert.equal((await c('GET', '/questions?list=1')).total, 0);
  assert.equal((await c('GET', `/questions?q=${enc(q.title)}`)).items[0].status, 'solved');
});

test('journey B: Amazon + Sliding Window', async () => {
  const c = await signup('b');
  const r = await c('GET', `/questions?company=amazon&topic=${enc('Sliding Window')}&sort=frequency`);
  assert.ok(r.total > 0 && r.items.every(q => q.topics.includes('Sliding Window') && q.frequency > 0));
  assert.deepEqual(r.items.map(q => q.frequency), r.items.map(q => q.frequency).sort((x, y) => y - x));
  const t = await c('GET', '/topics?company=amazon');
  assert.equal(t.main.find(x => x.name === 'Sliding Window').total, r.total);
  await c('PUT', `/questions/${r.items[0].id}/list`);
  assert.equal((await c('GET', '/questions?list=1&company=amazon')).total, 1);
});

test('journey C: SQL joins stay apart from DSA', async () => {
  const c = await signup('c');
  const r = await c('GET', `/questions?category=SQL&topic=${enc('LEFT JOIN')}`);
  assert.ok(r.total > 0 && r.items.every(q => q.category === 'SQL'));
  await c('PUT', `/questions/${r.items[0].id}/list`);
  assert.equal((await c('GET', '/questions?list=1&category=SQL')).total, 1);
  const t = await c('GET', '/topics');
  assert.equal(t.sql.length, 21);
  assert.ok(!t.main.concat(t.other).some(x => /JOIN|Database/.test(x.name)));
});

test('journeys D and E: revision, outcome, and data after logging in again', async () => {
  const c = await signup('d');
  const { items: [q] } = await c('GET', '/questions?difficulty=HARD');
  const { today } = await c('GET', '/revisions'), next = addDays(monday(today), 8);
  await c('PUT', `/questions/${q.id}/revision`, { date: next, priority: 'high', notes: 'two pointers' });
  await c('PUT', `/questions/${q.id}/revision`, { date: next, priority: 'high', notes: 'two pointers' });
  await c('PUT', `/questions/${q.id}/note`, { note: 'remember the edge case' });
  let r = await c('GET', '/revisions');
  assert.equal(r.pending.length, 1); assert.equal(r.pending[0].date, next);
  await c('POST', `/revisions/${r.pending[0].id}/complete`, { outcome: 'struggling', notes: 'slow', next_date: next });
  await c('POST', `/revisions/${r.pending[0].id}/complete`, { outcome: 'independent' }, 404);
  r = await c('GET', '/revisions');
  await c('POST', `/revisions/${r.pending[0].id}/complete`, { outcome: 'independent' });
  await c('POST', '/auth/logout'); await c('GET', '/stats', undefined, 401);
  await c('POST', '/auth/login', { email: mail('d').toUpperCase(), password: 'correct horse' });
  const [h] = await c('GET', '/revisions/history');
  assert.deepEqual(h.revisions.map(x => x.outcome), ['independent', 'struggling']);
  assert.equal(h.note, 'remember the edge case'); assert.ok(h.first_solved_at);
  await c('PUT', `/questions/${q.id}/revision`, { date: '2020-01-01', priority: 'high' }, 400);
  await c('PUT', `/questions/${q.id}/revision`, { date: '2027-02-30', priority: 'high' }, 400);
});

test('users cannot see or change each other\'s data', async () => {
  const x = await signup('x'), y = await signup('y');
  const { items: [q] } = await x('GET', '/questions'), { today } = await x('GET', '/revisions');
  await x('PUT', `/questions/${q.id}/revision`, { date: today, priority: 'low' });
  await x('PUT', `/questions/${q.id}/note`, { note: 'private' });
  const id = (await x('GET', '/revisions')).pending[0].id;
  await y('POST', `/revisions/${id}/complete`, { outcome: 'independent' }, 404);
  await y('DELETE', `/revisions/${id}`, undefined, 404);
  const seen = (await y('GET', '/questions')).items[0];
  assert.deepEqual([seen.note, seen.revision, seen.status], [null, null, 'not_started']);
});

test('accounts: validation, reset is single use and ends sessions, login is rate limited', async t => {
  const c = await signup('p');
  await client()('POST', '/auth/signup', { name: 'p', email: mail('p'), password: 'correct horse' }, 409);
  await client()('POST', '/auth/signup', { name: 'p', email: 'nope', password: 'correct horse' }, 400);
  await client()('POST', '/auth/signup', { name: 'p', email: mail('z'), password: 'short' }, 400);
  let link; const log = t.mock.method(console, 'log', m => { link = m; });
  await client()('POST', '/auth/forgot', { email: mail('nobody') });
  await client()('POST', '/auth/forgot', { email: mail('p') });
  for (let i = 0; i < 50 && !link; i++) await new Promise(r => setTimeout(r, 20));
  log.mock.restore();
  const token = link.split('token=')[1];
  await client()('POST', '/auth/reset', { token, password: 'new password' });
  await client()('POST', '/auth/reset', { token, password: 'new password' }, 400);
  await c('GET', '/auth/me', undefined, 401);
  for (let i = 0; i < 10; i++) await client()('POST', '/auth/login', { email: mail('p'), password: 'correct horse' }, 401);
  await client()('POST', '/auth/login', { email: mail('p'), password: 'new password' }, 429);
});

test('streak counts back from today or yesterday', () => {
  assert.equal(streak(['2026-03-02', '2026-03-01', '2026-02-28'], '2026-03-02'), 3);
  assert.equal(streak(['2026-03-01', '2026-02-27'], '2026-03-02'), 1);
  assert.equal(streak(['2026-02-28'], '2026-03-02'), 0);
  assert.equal(streak([], '2026-03-02'), 0);
});
