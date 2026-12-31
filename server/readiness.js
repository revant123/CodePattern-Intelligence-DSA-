import { Router } from 'express';
import { rows } from './db.js';
import { bad } from './util.js';
import { DONE, LEVELS } from './bank.js';
import { MAIN_PATTERNS } from './topics.js';

export const readiness = Router();

// Coverage = the user's solved questions that are in the company's "All" list / all questions in that list.
// Worked out from the one global progress row per question, so solving a question counts for every company listing it.
const ranked = user => rows(`WITH r AS (
    SELECT c.name, c.slug, count(q.id)::int total, count(q.id) FILTER (WHERE p.status IN ${DONE})::int solved, ${LEVELS}
    FROM companies c LEFT JOIN company_questions cq ON cq.company_id = c.id AND cq.appearance_period = 'all'
    LEFT JOIN questions q ON q.id = cq.question_id LEFT JOIN user_progress p ON p.question_id = q.id AND p.user_id = $1 GROUP BY c.id)
  SELECT *, CASE WHEN total > 0 THEN rank() OVER (ORDER BY solved::float / nullif(total, 0) DESC NULLS LAST)::int END rank
  FROM r ORDER BY solved::float / nullif(total, 0) DESC NULLS LAST, solved DESC, total DESC, name`, [user]);

readiness.get('/readiness', async (req, res) => {
  const all = await ranked(req.user.id);
  res.json(req.query.top ? all.slice(0, 5) : all);
});
readiness.get('/readiness/:slug', async (req, res) => {
  const all = await ranked(req.user.id), c = all.find(x => x.slug === req.params.slug) ?? bad('Company not found.', 404);
  res.json({ ...c, ranked: all.filter(x => x.total).length });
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
  const u = req.user.id, size = 20; // very short lists swing from 0 to 100% on one question, so they say little about a gap
  const [companies, patterns, frequent] = await Promise.all([
    rows(`WITH low AS (SELECT c.id, c.name, count(*) total, count(*) FILTER (WHERE p.status IN ${DONE}) solved FROM companies c
          JOIN company_questions cq ON cq.company_id = c.id AND cq.appearance_period = 'all' LEFT JOIN user_progress p ON p.question_id = cq.question_id AND p.user_id = $1
          GROUP BY c.id HAVING count(*) >= ${size} ORDER BY count(*) FILTER (WHERE p.status IN ${DONE})::float / count(*), count(*) DESC LIMIT 5)
      SELECT low.name AS for, low.solved::int, low.total::int, x.* FROM low, LATERAL (SELECT ${CARD} FROM company_questions cq JOIN questions q ON q.id = cq.question_id ${OPEN}
        AND cq.company_id = low.id AND cq.appearance_period = 'all' ORDER BY cq.frequency_score DESC, q.company_count DESC, q.title LIMIT 5) x
      ORDER BY low.solved::float / low.total, low.total DESC`, [u]),
    rows(`WITH weak AS (SELECT t.topic_name AS name, count(*) total, count(*) FILTER (WHERE p.status IN ${DONE}) solved FROM question_topics t
          LEFT JOIN user_progress p ON p.question_id = t.question_id AND p.user_id = $1 WHERE t.topic_name = ANY($2)
          GROUP BY 1 HAVING count(*) >= ${size} ORDER BY count(*) FILTER (WHERE p.status IN ${DONE})::float / count(*), count(*) DESC LIMIT 5)
      SELECT weak.name AS for, weak.solved::int, weak.total::int, x.* FROM weak, LATERAL (SELECT ${CARD} FROM question_topics t JOIN questions q ON q.id = t.question_id ${OPEN}
        AND t.topic_name = weak.name ORDER BY q.company_count DESC, q.title LIMIT 5) x
      ORDER BY weak.solved::float / weak.total, weak.total DESC`, [u, MAIN_PATTERNS]),
    rows(`SELECT ${CARD} FROM questions q ${OPEN} ORDER BY q.company_count DESC, q.title LIMIT 5`, [u]),
  ]);
  res.json({ companies: spread(companies, 'for'), patterns: spread(patterns, 'for'), frequent });
});
