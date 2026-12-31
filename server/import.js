// Usage: npm run import [dataset folder]. Safe to run repeatedly: ids stay stable, so user data stays linked.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'csv-parse/sync';
import { pool, tx } from './db.js';
import { RENAME, curatedTopics } from './topics.js';
import { TECHNIQUES, techniquesOf } from './techniques.js';
import { SQL_QUESTIONS } from './sql-patterns.js';

const dir = process.argv[2] ?? new URL('../data', import.meta.url).pathname;
const FILES = {
  '1. Thirty Days.csv': 'thirty_days', '2. Three Months.csv': 'three_months', '3. Six Months.csv': 'six_months',
  '4. More Than Six Months.csv': 'more_than_six_months', '5. All.csv': 'all',
};
const slugify = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const companies = new Map(), questions = new Map(), links = new Map();
let files = 0, allRows = 0;
for (const entry of (await readdir(dir, { withFileTypes: true })).filter(e => e.isDirectory()).sort((a, b) => a.name < b.name ? -1 : 1)) {
  const company = slugify(entry.name);
  if (companies.has(company)) throw new Error(`Two folders map to company "${company}"`);
  companies.set(company, entry.name);
  for (const file of await readdir(join(dir, entry.name))) {
    const where = `${entry.name}/${file}`, period = FILES[file];
    if (!period) throw new Error(`Unexpected file ${where}`);
    files++;
    // One source file has no Topics column, so short rows are allowed
    for (const r of parse(await readFile(join(dir, entry.name, file)), { bom: true, columns: true, skip_empty_lines: true, relax_column_count_less: true })) {
      const slug = r.Link?.match(/^https:\/\/leetcode\.com\/problems\/([a-z0-9-]+)\/?$/)?.[1];
      const freq = Number(r.Frequency), acc = Number(r['Acceptance Rate']) * 10000; // source holds percent / 10,000
      if (!slug || !r.Title || !['EASY', 'MEDIUM', 'HARD'].includes(r.Difficulty) || !(freq >= 0 && freq <= 100) || !(acc >= 0 && acc <= 100))
        throw new Error(`Invalid row in ${where}: ${JSON.stringify(r)}`);
      if (period === 'all') allRows++;
      const topics = (r.Topics ?? '').split(',').map(t => t.trim()).filter(Boolean);
      const known = questions.get(slug);
      if (!known) questions.set(slug, { title: r.Title, difficulty: r.Difficulty, acc, url: r.Link, topics });
      else if (!known.topics.length) known.topics = topics;
      links.set(`${company}|${slug}|${period}`, [company, slug, freq, period]);
    }
  }
}
if (!questions.size) throw new Error(`No questions found in ${dir}`);

const topicRows = new Map(), addTopic = (slug, name, source) => {
  const k = `${slug}|${name}`;
  if (!topicRows.has(k)) topicRows.set(k, [slug, name, source]);
};
const unclassified = [];
for (const [slug, q] of questions) {
  q.category = q.topics.includes('Database') || SQL_QUESTIONS.has(slug) ? 'SQL' : 'DSA';
  for (const t of q.topics) addTopic(slug, RENAME[t] ?? t, 'dataset');
  if (q.category === 'SQL' && !SQL_QUESTIONS.has(slug)) unclassified.push(slug);
  for (const t of q.category === 'SQL' ? SQL_QUESTIONS.get(slug) ?? [] : [...curatedTopics(q.title, q.topics), ...techniquesOf(slug)]) addTopic(slug, t, 'curated');
}
const lost = Object.values(TECHNIQUES).flat().filter(s => questions.get(s)?.category !== 'DSA');
if (lost.length) throw new Error(`techniques.js names questions that are not DSA questions in the dataset: ${lost.join(', ')}`);
const col = (list, i) => list.map(r => r[i]);

await tx(async c => {
  await c.query('SELECT pg_advisory_xact_lock(7001)'); // one import at a time
  await c.query(`INSERT INTO companies (slug, name) SELECT * FROM unnest($1::text[], $2::text[])
    ON CONFLICT (slug) DO UPDATE SET name = excluded.name`, [[...companies.keys()], [...companies.values()]]);
  const q = [...questions].map(([slug, v]) => [slug, v.title, v.difficulty, v.acc, v.url, v.category]);
  await c.query(`INSERT INTO questions (leetcode_slug, title, difficulty, acceptance_rate, leetcode_url, category)
    SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::numeric[], $5::text[], $6::text[])
    ON CONFLICT (leetcode_slug) DO UPDATE SET title = excluded.title, difficulty = excluded.difficulty,
      acceptance_rate = excluded.acceptance_rate, leetcode_url = excluded.leetcode_url, category = excluded.category`,
    [0, 1, 2, 3, 4, 5].map(i => col(q, i)));
  await c.query('DELETE FROM question_topics');
  const t = [...topicRows.values()];
  await c.query(`INSERT INTO question_topics (question_id, topic_name, source)
    SELECT q.id, t.name, t.source FROM unnest($1::text[], $2::text[], $3::text[]) t(slug, name, source)
    JOIN questions q ON q.leetcode_slug = t.slug`, [0, 1, 2].map(i => col(t, i)));
  await c.query('DELETE FROM company_questions');
  const l = [...links.values()];
  await c.query(`INSERT INTO company_questions (company_id, question_id, frequency_score, appearance_period)
    SELECT c.id, q.id, l.freq, l.period FROM unnest($1::text[], $2::text[], $3::numeric[], $4::appearance_period[]) l(company, slug, freq, period)
    JOIN companies c ON c.slug = l.company JOIN questions q ON q.leetcode_slug = l.slug`, [0, 1, 2, 3].map(i => col(l, i)));
  await c.query(`UPDATE questions q SET
    company_count = (SELECT count(DISTINCT company_id) FROM company_questions WHERE question_id = q.id AND appearance_period = 'all'),
    recent_period = (SELECT min(appearance_period) FROM company_questions WHERE question_id = q.id)`);
  // Verify what the database holds against what was read, before committing
  const { rows: [n] } = await c.query(`SELECT (SELECT count(*)::int FROM company_questions) links,
    (SELECT count(*)::int FROM company_questions WHERE appearance_period = 'all') all_links, (SELECT count(*)::int FROM question_topics) topics`);
  if (n.links !== links.size || n.topics !== topicRows.size) throw new Error(`Import mismatch: ${JSON.stringify(n)}`);
  console.log(`${files} files, ${companies.size} companies, ${questions.size} questions, ${allRows} all-time rows read, ${n.all_links} stored, ${n.links} company links in total`);
});
await pool.query('ANALYZE');
if (unclassified.length) console.warn('SQL questions without a pattern (add them to sql-patterns.js):', unclassified.join(', '));
const top = await pool.query('SELECT title, company_count FROM questions ORDER BY company_count DESC LIMIT 5');
console.log('Most listed:', top.rows.map(r => `${r.title} ${r.company_count}`).join(', '));
await pool.end();
