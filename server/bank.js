import { Router } from 'express';
import { one, rows } from './db.js';
import { bad, int, pick } from './util.js';
import { MAIN_PATTERNS } from './topics.js';
import { SQL_PATTERNS } from './sql-patterns.js';

export const STATUSES = ['not_started', 'attempted', 'solved', 'needs_revision', 'mastered'];
const PRIORITY = `CASE WHEN q.company_count >= 10 THEN 'high' WHEN q.company_count >= 3 THEN 'medium' ELSE 'low' END`;
const HARDNESS = `CASE q.difficulty WHEN 'EASY' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END`;
const PAGE = 30;
const COMPANIES = `SELECT c.name, c.slug, count(DISTINCT question_id)::int questions
  FROM companies c LEFT JOIN company_questions cq ON cq.company_id = c.id GROUP BY c.id ORDER BY questions DESC, c.name`;
export const bank = Router();

// Public: dataset facts for the landing page, never user data
export const showcase = Router();
showcase.use((req, res, next) => { res.set('Cache-Control', 'public, max-age=3600'); next(); });
showcase.get('/', async (req, res) => {
  const [companies, top] = await Promise.all([rows(COMPANIES), rows('SELECT title, difficulty, company_count FROM questions ORDER BY company_count DESC, title LIMIT 8')]);
  res.json({ companies, top });
});
showcase.get('/:slug', async (req, res) => {
  res.json(await rows(`SELECT q.title, q.difficulty, cq.frequency_score AS frequency FROM company_questions cq
    JOIN companies c ON c.id = cq.company_id JOIN questions q ON q.id = cq.question_id
    WHERE c.slug = $1 AND cq.appearance_period = 'all' ORDER BY frequency DESC, q.company_count DESC, q.title LIMIT 5`, [req.params.slug]));
});

bank.get('/companies', async (req, res) => res.json(await rows(COMPANIES)));

// Patterns with question counts and the user's solved counts, optionally for one company
bank.get('/topics', async (req, res) => {
  const company = req.query.company ? String(req.query.company) : null;
  const found = await rows(`SELECT t.topic_name AS name, q.category, count(*)::int total,
      count(*) FILTER (WHERE p.status IN ('solved','mastered'))::int solved, count(p.id)::int started
    FROM question_topics t JOIN questions q ON q.id = t.question_id
    LEFT JOIN user_progress p ON p.question_id = q.id AND p.user_id = $1
    WHERE t.topic_name <> 'Database' AND (q.category = 'DSA' OR t.source = 'curated')
      AND ($2::text IS NULL OR q.id IN (SELECT question_id FROM company_questions JOIN companies c ON c.id = company_id WHERE c.slug = $2))
    GROUP BY 1, 2 ORDER BY total DESC, 1`, [req.user.id, company]);
  const get = (category, name) => found.find(t => t.category === category && t.name === name) ?? { name, category, total: 0, solved: 0, started: 0 };
  const dsa = found.filter(t => t.category === 'DSA');
  res.json({
    main: MAIN_PATTERNS.map(n => get('DSA', n)),
    other: dsa.filter(t => !MAIN_PATTERNS.includes(t.name)),
    sql: Object.values(SQL_PATTERNS).map(n => get('SQL', n)),
  });
});

bank.get('/questions', async (req, res) => {
  const f = req.query, args = [req.user.id], where = [];
  const arg = v => `$${args.push(v)}`;
  let join = '', extra = '';
  if (f.company) {
    const c = await one('SELECT id FROM companies WHERE slug = $1', [String(f.company)]);
    if (!c) bad('Company not found.', 404);
    // Frequency is the company's all-time score, or its latest period score for the few rows missing from "All"
    join = `JOIN (SELECT question_id, (array_agg(frequency_score ORDER BY appearance_period DESC))[1] frequency,
      min(appearance_period) period FROM company_questions WHERE company_id = ${arg(c.id)} GROUP BY 1) cq ON cq.question_id = q.id`;
    extra = ', cq.frequency, cq.period AS company_period';
  }
  if (f.id) where.push(`q.id = ${arg(int(f.id, 'Question'))}`);
  if (f.category) where.push(`q.category = ${arg(pick(f.category, ['DSA', 'SQL'], 'Category'))}`);
  if (f.topic) where.push(`EXISTS (SELECT 1 FROM question_topics t WHERE t.question_id = q.id AND t.topic_name = ${arg(String(f.topic))})`);
  if (f.difficulty) where.push(`q.difficulty = ${arg(pick(f.difficulty, ['EASY', 'MEDIUM', 'HARD'], 'Difficulty'))}`);
  if (f.priority) where.push(`${PRIORITY} = ${arg(pick(f.priority, ['high', 'medium', 'low'], 'Priority'))}`);
  if (f.status) where.push(`coalesce(p.status, 'not_started') = ${arg(pick(f.status, STATUSES, 'Status'))}`);
  if (f.q) where.push(`strpos(lower(q.title), lower(${arg(String(f.q).trim().slice(0, 100))})) > 0`);
  if (f.list) where.push('p.in_list');
  const sorts = { companies: 'q.company_count DESC', title: '', easiest: `${HARDNESS}, q.company_count DESC`, hardest: `${HARDNESS} DESC, q.company_count DESC`,
    ...(f.company && { frequency: 'cq.frequency DESC, q.company_count DESC' }), ...(f.list && { added: 'p.date_added DESC' }) };
  const sort = sorts[pick(f.sort || 'companies', Object.keys(sorts), 'Sort')];
  const page = f.page ? int(f.page, 'Page') : 0;
  const from = `FROM questions q ${join} LEFT JOIN user_progress p ON p.question_id = q.id AND p.user_id = $1
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`;
  const [{ total }, items] = await Promise.all([
    one(`SELECT count(*)::int total ${from}`, args),
    rows(`SELECT q.id, q.title, q.difficulty, q.acceptance_rate, q.leetcode_url, q.category, q.company_count, q.recent_period,
      ${PRIORITY} AS priority, coalesce(p.status, 'not_started') status, coalesce(p.in_list, false) in_list, p.date_added,
      (SELECT array_agg(topic_name ORDER BY source, id) FROM question_topics t WHERE t.question_id = q.id AND topic_name <> 'Database') topics,
      (SELECT note FROM user_notes n WHERE n.question_id = q.id AND n.user_id = $1) note,
      (SELECT json_build_object('id', r.id, 'date', r.scheduled_date, 'priority', r.priority, 'notes', r.notes)
        FROM revision_schedule r WHERE r.question_id = q.id AND r.user_id = $1 AND r.status = 'scheduled') revision ${extra}
      ${from} ORDER BY ${sort ? sort + ',' : ''} q.title, q.id LIMIT ${PAGE} OFFSET ${page * PAGE}`, args),
  ]);
  res.json({ total, items, pageSize: PAGE });
});

bank.get('/questions/:id/companies', async (req, res) => {
  res.json(await rows(`SELECT c.name, c.slug, max(frequency_score) FILTER (WHERE appearance_period = 'all') frequency,
      bool_or(appearance_period = 'all') in_all, min(appearance_period) period
    FROM company_questions cq JOIN companies c ON c.id = cq.company_id WHERE cq.question_id = $1
    GROUP BY c.id ORDER BY frequency DESC NULLS LAST, c.name`, [int(req.params.id, 'Question')]));
});
