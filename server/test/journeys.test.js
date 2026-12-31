// Runs against DATABASE_URL with the dataset imported. Creates its own users and deletes them.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../app.js';
import { pool, rows } from '../db.js';
import { streak } from '../planner.js';
import { addDays, monday } from '../util.js';
import { TECHNIQUES } from '../techniques.js';
import { readList, source } from '../leetcode.js';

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

// Every company's coverage worked out a second way, directly from the raw tables
const expected = async who => new Map((await rows(`SELECT c.slug, (SELECT count(DISTINCT question_id)::int FROM company_questions WHERE company_id = c.id AND appearance_period = 'all') total,
  (SELECT count(DISTINCT p.question_id)::int FROM user_progress p JOIN users u ON u.id = p.user_id WHERE u.email = $1 AND p.status IN ('solved','mastered')
    AND EXISTS (SELECT 1 FROM company_questions x WHERE x.company_id = c.id AND x.question_id = p.question_id AND x.appearance_period = 'all')) solved FROM companies c`, [mail(who)])).map(r => [r.slug, r]));
const solvedBySlug = async c => new Map((await c('GET', '/readiness')).map(r => [r.slug, r.solved]));
async function check(c, who) {
  const want = await expected(who), got = await c('GET', '/readiness');
  assert.equal(got.length, 470);
  for (const r of got) assert.deepEqual([r.slug, r.solved, r.total], [r.slug, want.get(r.slug).solved, want.get(r.slug).total]);
  const share = got.filter(r => r.total).map(r => r.solved / r.total);
  assert.deepEqual(share, [...share].sort((a, b) => b - a));
  for (const r of got) assert.deepEqual([0, 1].map(i => Object.values(r.levels).reduce((a, l) => a + l[i], 0)), [r.solved, r.total]);
}
const listing = async id => (await rows(`SELECT c.slug FROM company_questions cq JOIN companies c ON c.id = cq.company_id WHERE question_id = $1 AND appearance_period = 'all'`, [id])).map(r => r.slug);

test('readiness: one solved question counts once for every company listing it, and for no other', async () => {
  const c = await signup('shared'), before = await solvedBySlug(c);
  assert.ok([...before.values()].every(n => n === 0));
  const [shared] = await rows(`SELECT q.id FROM questions q WHERE (SELECT count(*) FROM company_questions cq JOIN companies c ON c.id = cq.company_id
    WHERE cq.question_id = q.id AND cq.appearance_period = 'all' AND c.slug IN ('amazon','tcs','cognizant')) = 3 LIMIT 1`);
  const [{ n }] = await rows('SELECT count(*)::int n FROM questions');
  for (const s of ['solved', 'solved', 'mastered']) await c('PUT', `/questions/${shared.id}/status`, { status: s });
  const listed = new Set(await listing(shared.id)), after = await solvedBySlug(c);
  assert.ok(['amazon', 'tcs', 'cognizant'].every(s => listed.has(s)));
  for (const [slug, got] of after) assert.equal(got, listed.has(slug) ? 1 : 0, slug);
  assert.equal((await rows('SELECT count(*)::int n FROM questions'))[0].n, n);
  assert.equal((await rows('SELECT count(*)::int n FROM user_progress p JOIN users u ON u.id = p.user_id WHERE u.email = $1', [mail('shared')]))[0].n, 1);
  await check(c, 'shared');
  for (const s of ['attempted', 'needs_revision']) { await c('PUT', `/questions/${shared.id}/status`, { status: s }); assert.ok([...(await solvedBySlug(c)).values()].every(x => x === 0), s); }
});

test('readiness: a question only Amazon lists changes only Amazon, and survives a new login', async () => {
  const c = await signup('only');
  const [q] = await rows(`SELECT question_id id FROM company_questions WHERE appearance_period = 'all' GROUP BY 1
    HAVING count(*) = 1 AND min(company_id) = (SELECT id FROM companies WHERE slug = 'amazon') LIMIT 1`);
  await c('PUT', `/questions/${q.id}/status`, { status: 'solved' });
  await c('POST', '/auth/logout'); await c('POST', '/auth/login', { email: mail('only'), password: 'correct horse' });
  assert.deepEqual([...await solvedBySlug(c)].filter(([, n]) => n), [['amazon', 1]]);
  const one = await c('GET', '/readiness/amazon'), list = await c('GET', '/questions?company=amazon');
  assert.equal(one.total, list.total);
  assert.equal((await c('GET', '/questions?company=amazon&status=open')).total, one.total - 1);
  assert.equal((await c('GET', '/questions?company=amazon&status=done')).items[0].id, q.id);
  assert.deepEqual([one.weeks.length, one.weeks[10].solved, one.weeks[11].solved], [12, 0, 1]);
  const all = await c('GET', '/readiness'), large = all.filter(r => r.total >= 20);
  assert.ok(large.every(r => r.rank >= 1) && all.filter(r => r.total < 20).every(r => r.rank === null) && all.filter(r => r.total).every(r => r.rank_all >= 1));
  assert.deepEqual([one.rank, one.ranked], [1, large.length]);
  assert.ok((await c('GET', '/readiness?top=5')).every(r => r.total >= 20));
  await c('GET', '/readiness/nobody', undefined, 404);
});

test('pattern completion moves for every pattern of a solved question', async () => {
  const c = await signup('pat'), { items: [q] } = await c('GET', `/questions?category=DSA&topic=${enc('Binary Search')}`);
  await c('PUT', `/questions/${q.id}/status`, { status: 'solved' });
  const t = await c('GET', '/topics'), all = [...t.main, ...t.techniques, ...t.other, ...t.sql];
  assert.ok(q.topics.length > 1 && q.topics.includes('Binary Search'));
  for (const x of all) assert.equal(x.solved, q.topics.includes(x.name) ? 1 : 0, x.name);
  assert.equal(all.find(x => x.name === 'Binary Search').total, (await c('GET', `/questions?category=DSA&topic=${enc('Binary Search')}`)).total);
  assert.equal(t.overall.DSA.solved, 1); assert.equal(t.overall.DSA.total + t.overall.SQL.total, 3393);
});

test('techniques are complete, counted once per question, and open their own list', async () => {
  const c = await signup('tech'), names = Object.keys(TECHNIQUES), slugs = new Set(Object.values(TECHNIQUES).flat());
  let t = await c('GET', '/topics');
  assert.deepEqual(t.techniques.map(x => [x.name, x.total]), names.map(n => [n, TECHNIQUES[n].length]));
  assert.equal(t.overall.Techniques.total, slugs.size);
  // Missing Number is in two techniques: both move, the overall count moves by one
  const { items } = await c('GET', `/questions?topic=${enc('Cyclic Sort')}`), q = items.find(x => x.title === 'Missing Number');
  await c('PUT', `/questions/${q.id}/status`, { status: 'solved' });
  t = await c('GET', '/topics');
  assert.deepEqual(t.techniques.filter(x => x.solved).map(x => x.name), ['Cyclic Sort', 'Bitwise XOR']);
  assert.equal(t.overall.Techniques.solved, 1);
});

test('celebration: a solve is reported once, and a pattern when its last question is solved', async () => {
  const c = await signup('party'), { items } = await c('GET', `/questions?topic=${enc('Two Heaps')}`), set = (id, status) => c('PUT', `/questions/${id}/status`, { status });
  assert.deepEqual(await set(items[0].id, 'attempted'), { ok: true, solved: false, finished: [] });
  for (const q of items.slice(0, -1)) assert.deepEqual(await set(q.id, 'solved'), { ok: true, solved: true, finished: [] });
  assert.deepEqual(await set(items.at(-1).id, 'solved'), { ok: true, solved: true, finished: ['Two Heaps'] });
  assert.deepEqual(await set(items.at(-1).id, 'mastered'), { ok: true, solved: false, finished: [] });
});

test('year calendar: 53 weeks from a Monday, holding only this user\'s days', async () => {
  const c = await signup('year'), { items } = await c('GET', '/questions'), empty = (await c('GET', '/stats')).year;
  assert.deepEqual([empty.days, monday(empty.from), addDays(empty.from, 52 * 7)], [[], empty.from, monday(empty.to)]);
  for (const q of items.slice(0, 3)) await c('PUT', `/questions/${q.id}/status`, { status: 'solved' });
  await rows(`INSERT INTO daily_activity (user_id, question_id, activity_date) SELECT id, $2, d FROM users, unnest($3::date[]) d WHERE email = $1`, [mail('year'), items[0].id, [empty.from, addDays(empty.from, -1)]]);
  assert.deepEqual((await c('GET', '/stats')).year.days, [{ date: empty.to, n: 3 }, { date: empty.from, n: 1 }]);
});

test('comparison: shared questions are the same from both sides and match the raw lists', async () => {
  const c = await signup('pair'), a = await c('GET', '/questions?company=amazon&also=google'), b = await c('GET', '/questions?company=google&also=amazon');
  const [{ n }] = await rows(`SELECT count(*)::int n FROM (SELECT question_id FROM company_questions cq JOIN companies c ON c.id = cq.company_id WHERE appearance_period = 'all' AND c.slug IN ('amazon', 'google') GROUP BY 1 HAVING count(*) = 2) x`);
  assert.ok(n > 0); assert.deepEqual([a.total, b.total], [n, n]);
  await c('PUT', `/questions/${a.items[0].id}/status`, { status: 'solved' });
  assert.equal((await c('GET', '/questions?company=google&also=amazon&status=done')).total, 1);
});

test('recommendations are unsolved, and improve ranks by company frequency, then difficulty', async () => {
  const c = await signup('rec'), { items } = await c('GET', '/questions');
  for (const q of items.slice(0, 5)) await c('PUT', `/questions/${q.id}/status`, { status: 'solved' });
  const r = await c('GET', '/recommendations'), done = new Set(items.slice(0, 5).map(q => q.id));
  for (const k of ['companies', 'patterns', 'frequent']) { assert.ok(r[k].length >= 3, k); assert.ok(r[k].every(q => !done.has(q.id)), k); assert.equal(new Set(r[k].map(q => q.id)).size, r[k].length); }
  const level = { EASY: 1, MEDIUM: 2, HARD: 3 }, best = (await c('GET', '/questions?company=amazon&status=open&sort=improve')).items;
  assert.ok(best.every(q => !done.has(q.id)));
  for (let i = 1; i < best.length; i++) assert.ok(best[i - 1].frequency > best[i].frequency || (best[i - 1].frequency === best[i].frequency && level[best[i - 1].difficulty] <= level[best[i].difficulty]));
});

test('LeetCode sync: marks verified questions once and never undoes manual progress', async t => {
  const c = await signup('lc'), at = s => new Date(Date.now() - s * 1000);
  const { items } = await c('GET', '/questions'), slug = q => q.leetcode_url.split('/problems/')[1].replace(/\/$/, '');
  const [a, b, m, n] = items;
  await c('PUT', `/questions/${m.id}/status`, { status: 'mastered' }); await c('PUT', `/questions/${n.id}/status`, { status: 'needs_revision' });
  let recent = [{ id: '1', slug: slug(a), at: at(60) }, { id: '2', slug: slug(a), at: at(50) }, { id: '3', slug: slug(m), at: at(40) }, { id: '4', slug: slug(n), at: at(30) }, { id: '5', slug: 'not-in-the-bank', at: at(20) }];
  const profile = t.mock.method(source, 'profile', async username => ({ username, solved: { All: 300, Easy: 100, Medium: 150, Hard: 50 }, recent }));
  await c('POST', '/leetcode/sync', undefined, 404); await c('PUT', '/leetcode', { username: 'bad name!' }, 400);
  assert.equal((await c('PUT', '/leetcode', { username: 'https://leetcode.com/u/someone/' })).solved, 1);
  assert.equal(profile.mock.calls[0].arguments[0], 'someone');
  const status = async q => { const { items: [x] } = await c('GET', `/questions?id=${q.id}`); return [x.status, x.source]; };
  assert.deepEqual([await status(a), await status(m), await status(n)], [['solved', 'leetcode'], ['mastered', 'manual'], ['needs_revision', 'manual']]);
  const s = await c('GET', '/leetcode');
  assert.deepEqual([s.account.username, s.account.status, s.account.solved.All, s.recent.length, s.sources.leetcode, s.sources.manual], ['someone', 'connected', 300, 5, 1, 1]);
  assert.equal((await c('GET', '/questions?list=1')).items.some(q => q.id === a.id), false);
  await check(c, 'lc');
  // A status changed by hand stays, because the same submissions are not applied again
  await c('PUT', `/questions/${a.id}/status`, { status: 'attempted' });
  assert.equal((await c('POST', '/leetcode/sync')).solved, 0);
  assert.deepEqual(await status(a), ['attempted', 'manual']);
  // New accepted answers count, including one newer than the "Needs revision" mark
  recent = [{ id: '6', slug: slug(b), at: at(5) }, { id: '7', slug: slug(n), at: at(-5) }];
  assert.equal((await c('POST', '/leetcode/sync')).solved, 2);
  profile.mock.mockImplementation(async () => { throw Object.assign(new Error('LeetCode did not answer.'), { status: 502, expose: true }); });
  t.mock.method(console, 'error', () => {});
  await c('POST', '/leetcode/sync', undefined, 502);
  const broken = (await c('GET', '/leetcode')).account;
  assert.equal(broken.status, 'error'); assert.ok(broken.last_synced_at);
  await c('DELETE', '/leetcode');
  assert.equal((await c('GET', '/leetcode')).account, null); assert.deepEqual(await status(b), ['solved', 'leetcode']);
});

test('importing a list marks matches, keeps manual progress and reports the rest', async () => {
  const c = await signup('csv'), { items } = await c('GET', '/questions'), two = items.find(q => q.title === 'Two Sum');
  await c('PUT', `/questions/${two.id}/status`, { status: 'mastered' });
  const r = await c('POST', '/leetcode/import', { text: '1. Two Sum\nhttps://leetcode.com/problems/lru-cache/description/\nPow(x, n)\nmerge-intervals\nmerge-intervals\nNo Such Question' });
  assert.deepEqual([r.matched, r.solved, r.unknown, r.examples], [4, 3, 1, ['No Such Question']]);
  const { items: [q] } = await c('GET', `/questions?id=${two.id}`); assert.equal(q.status, 'mastered');
  assert.equal((await c('GET', '/leetcode')).sources.import, 3);
  await check(c, 'csv');
  await client()('POST', '/leetcode/import', { text: 'Two Sum' }, 401);
  const known = new Map([['two-sum', 'two-sum'], ['two sum', 'two-sum'], ['stack', 'stack']]);
  assert.deepEqual(readList('id,Title,Topics,Status\n1,Two Sum,Stack,Accepted\n2,Other,Stack,Accepted\n3,Stack,x,Attempted', known), { slugs: ['two-sum'], unknown: ['Other'] });
});
