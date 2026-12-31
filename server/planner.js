import { Router } from 'express';
import { one, rows, tx } from './db.js';
import { addDays, bad, date, int, monday, pick, text, today } from './util.js';
import { DONE, STATUSES } from './bank.js';
import { SQL_PATTERNS } from './sql-patterns.js';
import { TECHNIQUES } from './techniques.js';
import { MAIN_PATTERNS } from './topics.js';

export const planner = Router();
planner.param('question', async (req, res, next, id) => {
  if (!await one('SELECT 1 FROM questions WHERE id = $1', [int(id, 'Question')])) bad('Question not found.', 404);
  next();
});
const logActivity = (c, user, question, day) =>
  c.query('INSERT INTO daily_activity (user_id, question_id, activity_date) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [user, question, day]);

const isDone = async (c, user, question) => (await c.query(`SELECT 1 FROM user_progress WHERE user_id = $1 AND question_id = $2 AND status IN ${DONE}`, [user, question])).rowCount > 0;
const PATTERNS = [...MAIN_PATTERNS, ...Object.keys(TECHNIQUES), ...Object.values(SQL_PATTERNS)];
// What the page celebrates: whether this change solved the question, and the patterns whose last open question it was
async function news(c, user, question, before) {
  if (before || !await isDone(c, user, question)) return { solved: false, finished: [] };
  const { rows: f } = await c.query(`SELECT t.topic_name AS name FROM question_topics t WHERE t.question_id = $2 AND t.topic_name = ANY($3) AND NOT EXISTS (
      SELECT 1 FROM question_topics x JOIN questions q ON q.id = x.question_id LEFT JOIN user_progress p ON p.question_id = x.question_id AND p.user_id = $1
      WHERE x.topic_name = t.topic_name AND q.category = (SELECT category FROM questions WHERE id = $2) AND (p.status IN ${DONE}) IS NOT TRUE) ORDER BY t.id`, [user, question, PATTERNS]);
  return { solved: true, finished: f.map(r => r.name) };
}

planner.put('/questions/:question/list', async (req, res) => {
  await rows(`INSERT INTO user_progress (user_id, question_id) VALUES ($1, $2)
    ON CONFLICT (user_id, question_id) DO UPDATE SET in_list = true, date_added = now() WHERE NOT user_progress.in_list`, [req.user.id, req.params.question]);
  res.json({ ok: true });
});
planner.delete('/questions/:question/list', async (req, res) => {
  await rows('UPDATE user_progress SET in_list = false WHERE user_id = $1 AND question_id = $2', [req.user.id, req.params.question]);
  res.json({ ok: true });
});
planner.put('/questions/:question/status', async (req, res) => {
  const status = pick(req.body.status, STATUSES, 'Status'), args = [req.user.id, req.params.question, status];
  const out = await tx(async c => {
    const before = await isDone(c, req.user.id, req.params.question);
    await c.query(`INSERT INTO user_progress AS p (user_id, question_id, status, first_attempted_at, first_solved_at)
      VALUES ($1, $2, $3, CASE WHEN $3 <> 'not_started' THEN now() END, CASE WHEN $3 IN ('solved','mastered') THEN now() END)
      ON CONFLICT (user_id, question_id) DO UPDATE SET status = $3, source = 'manual', updated_at = now(),
        first_attempted_at = CASE WHEN $3 <> 'not_started' THEN coalesce(p.first_attempted_at, now()) END,
        first_solved_at = CASE WHEN $3 IN ('solved','mastered') THEN coalesce(p.first_solved_at, now()) WHEN $3 <> 'not_started' THEN p.first_solved_at END`, args);
    if (['attempted', 'solved', 'mastered'].includes(status)) await logActivity(c, req.user.id, req.params.question, today(req));
    return news(c, req.user.id, req.params.question, before);
  });
  res.json({ ok: true, ...out });
});
planner.put('/questions/:question/note', async (req, res) => {
  const note = text(req.body.note, 'Note', 5000, false), args = [req.user.id, req.params.question];
  if (note) await rows(`INSERT INTO user_notes (user_id, question_id, note) VALUES ($1, $2, $3)
    ON CONFLICT (user_id, question_id) DO UPDATE SET note = excluded.note, updated_at = now()`, [...args, note]);
  else await rows('DELETE FROM user_notes WHERE user_id = $1 AND question_id = $2', args);
  res.json({ ok: true });
});

const schedule = (c, user, question, day, priority, notes) => c.query(
  `INSERT INTO revision_schedule (user_id, question_id, scheduled_date, priority, notes) VALUES ($1, $2, $3, $4, $5)
   ON CONFLICT (user_id, question_id) WHERE status = 'scheduled'
   DO UPDATE SET scheduled_date = excluded.scheduled_date, priority = excluded.priority, notes = excluded.notes`, [user, question, day, priority, notes]);
function futureDate(v, req) {
  const d = date(v);
  return d >= today(req) ? d : bad('Choose today or a later date.');
}
// Schedules a revision, or moves the one already open for this question
planner.put('/questions/:question/revision', async (req, res) => {
  const day = futureDate(req.body.date, req), priority = pick(req.body.priority, ['high', 'medium', 'low'], 'Priority');
  const notes = text(req.body.notes, 'Notes', 2000, false);
  await tx(async c => {
    await schedule(c, req.user.id, req.params.question, day, priority, notes);
    await c.query(`INSERT INTO user_progress AS p (user_id, question_id, status) VALUES ($1, $2, 'needs_revision')
      ON CONFLICT (user_id, question_id) DO UPDATE SET status = 'needs_revision', source = 'manual', updated_at = now()
      WHERE p.status IN ('not_started', 'attempted')`, [req.user.id, req.params.question]);
  });
  res.json({ ok: true });
});
planner.delete('/revisions/:id', async (req, res) => {
  const r = await one(`DELETE FROM revision_schedule WHERE id = $1 AND user_id = $2 AND status = 'scheduled' RETURNING id`, [int(req.params.id, 'Revision'), req.user.id]);
  if (!r) bad('Revision not found.', 404);
  res.json({ ok: true });
});
planner.post('/revisions/:id/complete', async (req, res) => {
  const outcome = pick(req.body.outcome, ['independent', 'hints', 'struggling'], 'Outcome'), notes = text(req.body.notes, 'Notes', 2000, false);
  const again = req.body.next_date ? futureDate(req.body.next_date, req) : null, day = today(req);
  const out = await tx(async c => {
    const { rows: [r] } = await c.query(`UPDATE revision_schedule SET status = 'completed' WHERE id = $1 AND user_id = $2 AND status = 'scheduled'
      RETURNING question_id, priority, notes`, [int(req.params.id, 'Revision'), req.user.id]);
    if (!r) bad('This revision was already completed or removed.', 404);
    await c.query('INSERT INTO revision_history (user_id, question_id, revision_date, outcome, notes) VALUES ($1, $2, $3, $4, $5)',
      [req.user.id, r.question_id, day, outcome, notes]);
    const solved = outcome !== 'struggling', before = await isDone(c, req.user.id, r.question_id);
    await c.query(`UPDATE user_progress SET source = 'manual', updated_at = now(), first_attempted_at = coalesce(first_attempted_at, now()),
        status = CASE WHEN NOT $3 THEN 'needs_revision' WHEN status = 'mastered' THEN 'mastered' ELSE 'solved' END,
        first_solved_at = CASE WHEN $3 THEN coalesce(first_solved_at, now()) ELSE first_solved_at END
      WHERE user_id = $1 AND question_id = $2`, [req.user.id, r.question_id, solved]);
    await logActivity(c, req.user.id, r.question_id, day);
    if (again) await schedule(c, req.user.id, r.question_id, again, r.priority, r.notes);
    return news(c, req.user.id, r.question_id, before);
  });
  res.json({ ok: true, ...out });
});
planner.get('/revisions', async (req, res) => {
  const cols = 'q.id question_id, q.title, q.difficulty, q.leetcode_url, q.category';
  const [pending, completed] = await Promise.all([
    rows(`SELECT r.id, r.scheduled_date date, r.priority, r.notes, p.status, ${cols} FROM revision_schedule r JOIN questions q ON q.id = r.question_id
      LEFT JOIN user_progress p ON p.question_id = r.question_id AND p.user_id = r.user_id
      WHERE r.user_id = $1 AND r.status = 'scheduled'
      ORDER BY date, CASE r.priority WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, q.title`, [req.user.id]),
    rows(`SELECT h.id, h.revision_date date, h.outcome, h.notes, ${cols} FROM revision_history h JOIN questions q ON q.id = h.question_id
      WHERE h.user_id = $1 ORDER BY date DESC, h.id DESC`, [req.user.id]),
  ]);
  const day = today(req);
  res.json({ today: day, week: monday(day), pending, completed });
});
planner.get('/revisions/history', async (req, res) => {
  res.json(await rows(`SELECT q.id question_id, q.title, q.difficulty, q.leetcode_url, q.category, p.first_attempted_at, p.first_solved_at,
      (SELECT note FROM user_notes n WHERE n.user_id = $1 AND n.question_id = q.id) note,
      (SELECT scheduled_date FROM revision_schedule r WHERE r.user_id = $1 AND r.question_id = q.id AND r.status = 'scheduled') next_date,
      json_agg(json_build_object('date', h.revision_date, 'outcome', h.outcome, 'notes', h.notes) ORDER BY h.revision_date DESC, h.id DESC) revisions
    FROM revision_history h JOIN questions q ON q.id = h.question_id
    LEFT JOIN user_progress p ON p.question_id = q.id AND p.user_id = $1
    WHERE h.user_id = $1 GROUP BY q.id, p.id ORDER BY max(h.revision_date) DESC, max(h.id) DESC`, [req.user.id]));
});

export function streak(days, day) { // days: distinct dates, newest first
  let expect = days[0] === day ? day : addDays(day, -1), n = 0;
  for (const d of days) { if (d !== expect) break; n++; expect = addDays(expect, -1); }
  return n;
}
planner.get('/stats', async (req, res) => {
  const day = today(req), week = monday(day), from = addDays(week, -52 * 7), u = req.user.id;
  const [counts, difficulty, activity, rev, listed, sql] = await Promise.all([
    one(`SELECT count(*) FILTER (WHERE in_list)::int in_list,
        count(*) FILTER (WHERE status IN ('solved','mastered'))::int completed,
        count(*) FILTER (WHERE in_list AND status NOT IN ('solved','mastered'))::int pending,
        count(*) FILTER (WHERE status = 'attempted')::int attempted,
        count(*) FILTER (WHERE status = 'needs_revision')::int needs_revision,
        count(*) FILTER (WHERE status = 'mastered')::int mastered,
        count(first_attempted_at)::int ever_attempted FROM user_progress WHERE user_id = $1`, [u]),
    rows(`SELECT q.difficulty, count(*)::int total, count(*) FILTER (WHERE p.status IN ('solved','mastered'))::int completed
      FROM user_progress p JOIN questions q ON q.id = p.question_id WHERE p.user_id = $1 AND (p.in_list OR p.status <> 'not_started') GROUP BY 1`, [u]),
    rows('SELECT activity_date date, count(*)::int n FROM daily_activity WHERE user_id = $1 GROUP BY 1 ORDER BY 1 DESC', [u]),
    one(`SELECT (SELECT count(*)::int FROM revision_history WHERE user_id = $1) done,
        (SELECT count(*)::int FROM revision_history WHERE user_id = $1 AND revision_date >= $3) done_week,
        count(*) FILTER (WHERE scheduled_date <= $2)::int due, count(*) FILTER (WHERE scheduled_date <= $4)::int due_week
      FROM revision_schedule WHERE user_id = $1 AND status = 'scheduled'`, [u, day, week, addDays(week, 6)]),
    rows('SELECT status, count(*)::int n FROM user_progress WHERE user_id = $1 AND in_list GROUP BY 1', [u]),
    one(`SELECT count(*)::int started, count(*) FILTER (WHERE p.status IN ('solved','mastered'))::int solved
      FROM user_progress p JOIN questions q ON q.id = p.question_id WHERE p.user_id = $1 AND q.category = 'SQL'`, [u]),
  ]);
  const pct = (a, b) => b ? Math.round(100 * a / b) : null;
  const byDay = new Map(activity.map(a => [a.date, a.n]));
  res.json({
    ...counts, sql, list_status: Object.fromEntries(listed.map(x => [x.status, x.n])), difficulty: ['EASY', 'MEDIUM', 'HARD'].map(d => difficulty.find(x => x.difficulty === d) ?? { difficulty: d, total: 0, completed: 0 }),
    streak: streak(activity.map(a => a.date), day),
    week_done: rev.done_week, week_total: rev.done_week + rev.due_week, week_pct: pct(rev.done_week, rev.done_week + rev.due_week),
    revisions_due: rev.due, revisions_done: rev.done, revision_pct: pct(rev.done, rev.done + rev.due),
    year: { from, to: day, days: activity.filter(a => a.date >= from && a.date <= day) },
    activity: Array.from({ length: 28 }, (_, i) => { const d = addDays(week, i - 21); return { date: d, n: byDay.get(d) ?? 0, future: d > day }; }),
  });
});
