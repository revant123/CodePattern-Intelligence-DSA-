import { Router } from 'express';
import { parse } from 'csv-parse/sync';
import { one, rows, tx } from './db.js';
import { bad, text, today } from './util.js';
import { limit } from './auth.js';

// LeetCode has no documented public API. This reads what a public profile page shows, without logging in:
// solved totals and the last 20 accepted submissions. It can stop working at any time, so the list import does not depend on it.
const QUERY = `query($u: String!) {
  matchedUser(username: $u) { username submitStatsGlobal { acSubmissionNum { difficulty count } } }
  recentAcSubmissionList(username: $u, limit: 20) { id titleSlug timestamp } }`;
export const source = { // an object so tests can replace the network call
  async profile(username) {
    let data;
    try {
      const r = await fetch('https://leetcode.com/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com' },
        body: JSON.stringify({ query: QUERY, variables: { u: username } }), signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error(`LeetCode answered ${r.status}`);
      data = await r.json();
    } catch (e) {
      console.error('LeetCode profile request failed:', e.message);
      bad('LeetCode did not answer. Try again later, or import a list of solved questions.', 502);
    }
    const u = data?.data?.matchedUser;
    if (!u) data?.errors?.some(e => /does not exist/i.test(e.message)) ? bad('LeetCode has no public profile with that username.', 404) : bad('LeetCode sent an answer we could not read. Try again later.', 502);
    return {
      username: u.username,
      solved: Object.fromEntries((u.submitStatsGlobal?.acSubmissionNum ?? []).map(x => [x.difficulty, Number(x.count) || 0])),
      recent: (data.data.recentAcSubmissionList ?? []).filter(s => s.id && s.titleSlug && Number(s.timestamp) > 0)
        .map(s => ({ id: String(s.id), slug: String(s.titleSlug), at: new Date(s.timestamp * 1000) })),
    };
  },
};

// Marks questions solved. Never lowers a status, and leaves "Needs revision" alone unless LeetCode shows a newer accepted answer.
const markSolved = async (c, user, slugs, times, from) => (await c.query(
  `INSERT INTO user_progress AS p (user_id, question_id, status, in_list, source, first_attempted_at, first_solved_at)
   SELECT $1, q.id, 'solved', false, $4, coalesce(min(s.at), now()), coalesce(min(s.at), now())
   FROM unnest($2::text[], $3::timestamptz[]) s(slug, at) JOIN questions q ON q.leetcode_slug = s.slug GROUP BY q.id
   ON CONFLICT (user_id, question_id) DO UPDATE SET status = 'solved', source = excluded.source, updated_at = now(),
     first_attempted_at = least(p.first_attempted_at, excluded.first_attempted_at), first_solved_at = least(p.first_solved_at, excluded.first_solved_at)
   WHERE p.status IN ('not_started','attempted') OR (p.status = 'needs_revision' AND $4 = 'leetcode' AND excluded.first_solved_at > p.updated_at)
   RETURNING question_id`, [user, slugs, times, from])).rowCount;

async function sync(req, username) {
  limit('leetcode:' + req.user.id, 20);
  const user = req.user.id, p = await source.profile(username);
  return tx(async c => {
    await c.query(`INSERT INTO user_connected_accounts (user_id, provider, external_username, connection_status, last_synced_at, solved) VALUES ($1, 'leetcode', $2, 'connected', now(), $3)
      ON CONFLICT (user_id, provider) DO UPDATE SET external_username = $2, connection_status = 'connected', last_error = NULL, last_synced_at = now(), solved = $3`, [user, p.username, p.solved]);
    const { rows: fresh } = await c.query(`INSERT INTO external_submission_records (user_id, external_submission_id, external_username, question_slug, submission_status, submitted_at)
      SELECT $1, s.id, $2, s.slug, 'accepted', s.at FROM unnest($3::text[], $4::text[], $5::timestamptz[]) s(id, slug, at)
      ON CONFLICT DO NOTHING RETURNING question_slug slug, submitted_at at`, [user, p.username, p.recent.map(s => s.id), p.recent.map(s => s.slug), p.recent.map(s => s.at)]);
    const slugs = fresh.map(s => s.slug), solved = await markSolved(c, user, slugs, fresh.map(s => s.at), 'leetcode');
    await c.query(`INSERT INTO daily_activity (user_id, question_id, activity_date) SELECT $1, q.id, s.day FROM unnest($2::text[], $3::date[]) s(slug, day)
      JOIN questions q ON q.leetcode_slug = s.slug ON CONFLICT DO NOTHING`, [user, slugs, fresh.map(s => today(req, s.at))]);
    return { username: p.username, checked: p.recent.length, solved };
  });
}

export const leetcode = Router();
leetcode.get('/leetcode', async (req, res) => {
  const [account, sources] = await Promise.all([
    one(`SELECT external_username username, connection_status status, last_error error, last_synced_at, solved FROM user_connected_accounts WHERE user_id = $1 AND provider = 'leetcode'`, [req.user.id]),
    rows(`SELECT source, count(*)::int n FROM user_progress WHERE user_id = $1 AND status IN ('solved','mastered') GROUP BY 1`, [req.user.id]),
  ]);
  const recent = account ? await rows(`SELECT s.external_submission_id id, s.question_slug slug, s.submitted_at, q.id question_id, q.title, p.status FROM external_submission_records s
    LEFT JOIN questions q ON q.leetcode_slug = s.question_slug LEFT JOIN user_progress p ON p.question_id = q.id AND p.user_id = s.user_id
    WHERE s.user_id = $1 AND s.external_username = $2 ORDER BY s.submitted_at DESC LIMIT 20`, [req.user.id, account.username]) : [];
  res.json({ account: account ?? null, recent, sources: { manual: 0, leetcode: 0, import: 0, ...Object.fromEntries(sources.map(s => [s.source, s.n])) } });
});
leetcode.put('/leetcode', async (req, res) => {
  const name = text(req.body.username, 'LeetCode username', 100).replace(/^https?:\/\/(www\.)?leetcode\.com\/(u\/)?/i, '').replace(/\/+$/, '');
  if (!/^[\w.-]{1,50}$/.test(name)) bad('Enter only your LeetCode username, for example the last part of leetcode.com/u/name.');
  res.json(await sync(req, name));
});
leetcode.post('/leetcode/sync', async (req, res) => {
  const a = await one(`SELECT external_username FROM user_connected_accounts WHERE user_id = $1 AND provider = 'leetcode'`, [req.user.id]) ?? bad('Connect a LeetCode account first.', 404);
  try { res.json(await sync(req, a.external_username)); }
  catch (e) {
    if (e.expose && e.status !== 429) await rows(`UPDATE user_connected_accounts SET connection_status = 'error', last_error = $2 WHERE user_id = $1 AND provider = 'leetcode'`, [req.user.id, e.message]);
    throw e;
  }
});
leetcode.delete('/leetcode', async (req, res) => {
  await rows(`DELETE FROM user_connected_accounts WHERE user_id = $1 AND provider = 'leetcode'`, [req.user.id]);
  res.json({ ok: true });
});

// Reads a CSV or a plain list, one question per row: a LeetCode link, a slug or an exact title.
// With a status column, only solved rows count. Returns { slugs, unknown }.
export function readList(input, known) { // known: Map of slug and lower-case title to slug
  let table;
  try { table = parse(input, { bom: true, skip_empty_lines: true, relax_column_count: true, relax_quotes: true, trim: true }); }
  catch { bad('That file is not a readable CSV or text list.'); }
  const head = table[0] ?? [], named = head.map((h, i) => /^(title ?slug|slug|url|link|title|problem|question|name)$/i.test(h) ? i : -1).filter(i => i >= 0);
  const status = named.length ? head.findIndex(h => /^(status|state|result|verdict)$/i.test(h)) : -1;
  const find = v => { const s = v.toLowerCase().trim(); return known.get(s.match(/leetcode\.com\/problems\/([a-z0-9-]+)/)?.[1] ?? s) ?? known.get(s.replace(/^\d+\.\s*/, '')); };
  const slugs = new Set(), unknown = [];
  for (const r of named.length ? table.slice(1) : table) {
    if (status >= 0 && !/^(ac|accepted|solved|mastered|done|completed?|yes|true)$/i.test(r[status] ?? '')) continue;
    // Unquoted titles such as "Pow(x, n)" contain a comma, so the whole row is tried too
    const cells = named.length ? named.map(i => r[i] ?? '') : [r.join(', '), ...r], hit = cells.map(find).find(Boolean);
    if (hit) slugs.add(hit); else unknown.push(cells.find(Boolean) ?? '');
  }
  return { slugs: [...slugs], unknown };
}
export async function imports(req, res, next) {
  if (req.method !== 'POST') return next();
  const input = text(req.body?.text, 'List', 1e6), known = new Map();
  for (const q of await rows('SELECT leetcode_slug slug, title FROM questions')) known.set(q.slug, q.slug).set(q.title.toLowerCase(), q.slug);
  const { slugs, unknown } = readList(input, known);
  const solved = await tx(c => markSolved(c, req.user.id, slugs, slugs.map(() => null), 'import'));
  res.json({ matched: slugs.length, solved, unknown: unknown.length, examples: unknown.slice(0, 5).map(s => s.slice(0, 80)) });
}
