# CodePattern Intelligence

Track DSA and SQL interview preparation by pattern and company: question bank, to-do list, revision planner, history and analytics.

- `client/`: React, Vite, Tailwind CSS, React Router, Lucide
- `server/`: Express REST API, PostgreSQL, the dataset importer
- `data/`: the [company-wise LeetCode dataset](https://github.com/liquidslr/leetcode-company-wise-problems), one folder per company (not committed)

## Run it locally

Needs Node 22.22 or later. PostgreSQL does not have to be installed: `npm run db` runs a real one from `server/.pgdata`.

```sh
cd server
npm install
cp .env.example .env
npm run db              # terminal 1, leave running
npm run db:setup        # terminal 2: create tables, import the dataset
npm run dev             # terminal 2: API on http://localhost:4000

cd client               # terminal 3
npm install
npm run dev             # app on http://localhost:5173
```

To use your own PostgreSQL, skip `npm run db` and set `DATABASE_URL`.

## Environment variables (`server/.env`)

| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT` | API port, 4000 by default |
| `APP_URL` | Frontend address, used in password reset links |
| `RESEND_API_KEY`, `MAIL_FROM` | Reset emails through Resend. Without a key, development prints the link in the server log and production logs an error |
| `NODE_ENV` | `production` turns on secure cookies |

## Commands (in `server/`)

| Command | What it does |
|---|---|
| `npm run migrate` | Creates missing tables. Safe to repeat |
| `npm run import [folder]` | Imports the dataset, `../data` by default. Safe to repeat: ids stay the same, so user data stays linked |
| `npm test` | API tests for the main journeys. Needs the database and an imported dataset. Creates its own users and deletes them |

`npm run build` in `client/` creates the production frontend.

## How the data is treated

- **Company count** is the number of companies with the question in their `All` file. It is the main ranking.
- **Frequency** is each company's own score out of 100, never an interview count.
- **Latest list** is the most recent period file that has the question. The snapshot is from 1 June 2025.
- **Acceptance rate** is stored in the CSVs as percent / 10,000 and converted on import.
- **SQL patterns** are assigned by hand in `server/sql-patterns.js`, because the dataset only has a "Database" tag. No question fits RIGHT JOIN.
- **Intervals** is matched by title, and grid or union-find traversals are added to **Graphs** (`server/topics.js`). These rows have `source = 'curated'` in `question_topics`.
- **Interview techniques** (`server/techniques.js`) are 15 short study lists, such as Two Heaps and Cyclic Sort, that the dataset has no tag for. They are based on [these notes](https://github.com/Chanda-Abdul/Several-Coding-Patterns-for-Solving-Data-Structures-and-Algorithms-Problems-during-Interviews) and checked by hand. Only the question lists were used, not the text.
- **Priority** comes from the company count: high 10+, medium 3 to 9, low 1 or 2.

## Coverage and LeetCode sync

- **Company coverage** is the user's Solved or Mastered questions in a company's `All` list, divided by that whole list. There is one progress row per user and question, so one solve counts for every company listing it. It is calculated on request (`server/readiness.js`), so nothing can go stale.
- 47 companies have no `All` list and are not ranked. Ola Cabs is the only one of them with recent lists, which its page shows.
- **Pattern completion** uses the same rule against every question with the pattern.
- **Compare** (`/compare`) uses all-time lists only. A shared question is one that is on both.
- **Year of practice** counts the questions marked attempted, solved or mastered, or revised, on each day, plus synced LeetCode submissions. Imported lists have no dates, so they are not on it.
- **LeetCode sync** (`server/leetcode.js`) reads a public profile: totals and the last 20 accepted submissions. LeetCode has no documented public API, so this can stop working without notice. No password or cookie is asked for. Usernames are not proven to belong to the user.
- Each submission is applied once and never lowers a status. `user_progress.source` records whether a status came from the user, a sync or an imported list.
- **Import** takes a CSV or a list of links or titles, for solves older than the last 20.

## Deploy

The live setup uses free plans: Neon (PostgreSQL), Render (API) and Vercel (frontend). Pushing to `main` redeploys the API and the frontend.

1. **Neon**: create a project and copy its direct (not pooled) connection string, with `sslmode=verify-full`.
2. **Dataset**: save it as `DATABASE_URL=...` in `server/.env.neon` (ignored by Git), then in `server/` run
   `node --env-file=.env.neon migrate.js && node --env-file=.env.neon import.js`.
3. **Render**: create a Blueprint from `render.yaml` and set `DATABASE_URL`, `APP_URL` (the Vercel address) and the Resend values.
4. **Vercel**: put the Render address in `client/vercel.json`, then deploy with `client` as the root directory. Vercel forwards `/api` to Render, so the login cookie stays on one domain.

Render's free plan sleeps when idle, so the first request after a quiet spell can take up to a minute.
