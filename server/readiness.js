import { Router } from 'express';
import { rows } from './db.js';
import { addDays, bad, monday, today } from './util.js';
import { DONE, LEVELS } from './bank.js';
import { MAIN_PATTERNS } from './topics.js';

export const readiness = Router();
const LARGE = 20; // shorter lists swing from 0 to 100% on a few questions, so they are ranked only on request

// Coverage = the user's solved questions that are in the company's "All" list / all questions in that list.
// Worked out from the one global progress row per question, so solving a question counts for every company listing it.
const ranked = user => rows(`WITH r AS (
    SELECT c.name, c.slug, count(q.id)::int total, count(q.id) FILTER (WHERE p.status IN ${DONE})::int solved, ${LEVELS}
    FROM companies c LEFT JOIN company_questions cq ON cq.company_id = c.id AND cq.appearance_period = 'all'
    LEFT JOIN questions q ON q.id = cq.question_id LEFT JOIN user_progress p ON p.question_id = q.id AND p.user_id = $1 GROUP BY c.id)
  SELECT *, CASE WHEN total >= ${LARGE} THEN rank() OVER (PARTITION BY total >= ${LARGE} ORDER BY solved::float / nullif(total, 0) DESC NULLS LAST)::int END rank,
    CASE WHEN total > 0 THEN rank() OVER (ORDER BY solved::float / nullif(total, 0) DESC NULLS LAST)::int END rank_all
  FROM r ORDER BY solved::float / nullif(total, 0) DESC NULLS LAST, solved DESC, total DESC, name`, [user]);

readiness.get('/readiness', async (req, res) => {
  const all = await ranked(req.user.id);
  res.json(req.query.top ? all.filter(c => c.total >= LARGE).slice(0, 5) : all);
});
readiness.get('/readiness/:slug', async (req, res) => {
  const all = await ranked(req.user.id), c = all.find(x => x.slug === req.params.slug) ?? bad('Company not found.', 404);
  const large = c.total >= LARGE, week = monday(today(req));
  const days = (await rows(`SELECT p.first_solved_at at FROM user_progress p JOIN company_questions cq ON cq.question_id = p.question_id AND cq.appearance_period = 'all'
    JOIN companies c ON c.id = cq.company_id WHERE p.user_id = $1 AND c.slug = $2 AND p.status IN ${DONE}`, [req.user.id, c.slug])).map(r => today(req, r.at));
  res.json({ ...c, rank: large ? c.rank : c.rank_all, ranked: all.filter(x => x.total >= (large ? LARGE : 1)).length,
    weeks: Array.from({ length: 12 }, (_, i) => { const date = addDays(week, 7 * (i - 11)), end = addDays(date, 6); return { date, solved: days.filter(d => d <= end).length }; }) });
});

const CARD = 'q.id, q.title, q.difficulty, q.leetcode_url, q.company_count, coalesce(p.in_list, false) in_list';
const OPEN = `LEFT JOIN user_progress p ON p.question_id = q.id AND p.user_id = $1 WHERE coalesce(p.status, 'not_started') NOT IN ${DONE}`;
// One question per company or pattern, never the same question twice
function spread(found, key) {
  const used = new Set(), out = new Map();
  for (const q of found) if (!out.has(q[key]) && !used.has(q.id)) { out.set(q[key], q); used.add(q.id); }
  return [...out.values()];
}
readiness.get('/recommendations', async (req, res) => {
  const u = req.user.id;
  const [companies, patterns, frequent] = await Promise.all([
    rows(`WITH low AS (SELECT c.id, c.name, count(*) total, count(*) FILTER (WHERE p.status IN ${DONE}) solved FROM companies c
          JOIN company_questions cq ON cq.company_id = c.id AND cq.appearance_period = 'all' LEFT JOIN user_progress p ON p.question_id = cq.question_id AND p.user_id = $1
          GROUP BY c.id HAVING count(*) >= ${LARGE} ORDER BY count(*) FILTER (WHERE p.status IN ${DONE})::float / count(*), count(*) DESC LIMIT 5)
      SELECT low.name AS for, low.solved::int, low.total::int, x.* FROM low, LATERAL (SELECT ${CARD} FROM company_questions cq JOIN questions q ON q.id = cq.question_id ${OPEN}
        AND cq.company_id = low.id AND cq.appearance_period = 'all' ORDER BY cq.frequency_score DESC, q.company_count DESC, q.title LIMIT 5) x
      ORDER BY low.solved::float / low.total, low.total DESC`, [u]),
    rows(`WITH weak AS (SELECT t.topic_name AS name, count(*) total, count(*) FILTER (WHERE p.status IN ${DONE}) solved FROM question_topics t
          LEFT JOIN user_progress p ON p.question_id = t.question_id AND p.user_id = $1 WHERE t.topic_name = ANY($2)
          GROUP BY 1 HAVING count(*) >= ${LARGE} ORDER BY count(*) FILTER (WHERE p.status IN ${DONE})::float / count(*), count(*) DESC LIMIT 5)
      SELECT weak.name AS for, weak.solved::int, weak.total::int, x.* FROM weak, LATERAL (SELECT ${CARD} FROM question_topics t JOIN questions q ON q.id = t.question_id ${OPEN}
        AND t.topic_name = weak.name ORDER BY q.company_count DESC, q.title LIMIT 5) x
      ORDER BY weak.solved::float / weak.total, weak.total DESC`, [u, MAIN_PATTERNS]),
    rows(`SELECT ${CARD} FROM questions q ${OPEN} ORDER BY q.company_count DESC, q.title LIMIT 5`, [u]),
  ]);
  res.json({ companies: spread(companies, 'for'), patterns: spread(patterns, 'for'), frequent });
});
