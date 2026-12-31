DO $$ BEGIN
  CREATE TYPE appearance_period AS ENUM ('thirty_days','three_months','six_months','more_than_six_months','all');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Global question data, written only by the importer
CREATE TABLE IF NOT EXISTS companies (
  id   int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  slug text NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS questions (
  id              int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  leetcode_slug   text NOT NULL UNIQUE,
  title           text NOT NULL,
  difficulty      text NOT NULL CHECK (difficulty IN ('EASY','MEDIUM','HARD')),
  acceptance_rate numeric(5,2) CHECK (acceptance_rate BETWEEN 0 AND 100),
  leetcode_url    text NOT NULL,
  category        text NOT NULL CHECK (category IN ('DSA','SQL')),
  company_count   int NOT NULL DEFAULT 0, -- distinct companies with the question in their "All" file
  recent_period   appearance_period
);
CREATE INDEX IF NOT EXISTS questions_rank ON questions (category, company_count DESC);
CREATE TABLE IF NOT EXISTS question_topics (
  id          int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question_id int NOT NULL REFERENCES questions ON DELETE CASCADE,
  topic_name  text NOT NULL,
  source      text NOT NULL CHECK (source IN ('dataset','curated')),
  UNIQUE (question_id, topic_name)
);
CREATE INDEX IF NOT EXISTS question_topics_name ON question_topics (topic_name, question_id);
CREATE TABLE IF NOT EXISTS company_questions (
  id                int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id        int NOT NULL REFERENCES companies ON DELETE CASCADE,
  question_id       int NOT NULL REFERENCES questions ON DELETE CASCADE,
  frequency_score   numeric(5,2) NOT NULL CHECK (frequency_score BETWEEN 0 AND 100),
  appearance_period appearance_period NOT NULL,
  UNIQUE (company_id, question_id, appearance_period)
);
CREATE INDEX IF NOT EXISTS company_questions_question ON company_questions (question_id);

-- Accounts
CREATE TABLE IF NOT EXISTS users (
  id            int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          text NOT NULL,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);
-- Only SHA-256 hashes of tokens are stored
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    int NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  user_id    int NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- Private per-user data. Question references do not cascade: removing a question must not erase someone's work.
CREATE TABLE IF NOT EXISTS user_progress (
  id                 int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id            int NOT NULL REFERENCES users ON DELETE CASCADE,
  question_id        int NOT NULL REFERENCES questions,
  status             text NOT NULL DEFAULT 'not_started'
                     CHECK (status IN ('not_started','attempted','solved','needs_revision','mastered')),
  in_list            boolean NOT NULL DEFAULT true, -- false once removed from the to-do list; progress is kept
  date_added         timestamptz NOT NULL DEFAULT now(),
  first_attempted_at timestamptz,
  first_solved_at    timestamptz,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);
CREATE TABLE IF NOT EXISTS user_notes (
  id          int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     int NOT NULL REFERENCES users ON DELETE CASCADE,
  question_id int NOT NULL REFERENCES questions,
  note        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);
CREATE TABLE IF NOT EXISTS revision_schedule (
  id             int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        int NOT NULL REFERENCES users ON DELETE CASCADE,
  question_id    int NOT NULL REFERENCES questions,
  scheduled_date date NOT NULL,
  priority       text NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
  status         text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed')),
  notes          text NOT NULL DEFAULT '',
  created_at     timestamptz NOT NULL DEFAULT now()
);
-- One open revision per question; scheduling again moves it
CREATE UNIQUE INDEX IF NOT EXISTS revision_open ON revision_schedule (user_id, question_id) WHERE status = 'scheduled';
CREATE TABLE IF NOT EXISTS revision_history (
  id            int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       int NOT NULL REFERENCES users ON DELETE CASCADE,
  question_id   int NOT NULL REFERENCES questions,
  revision_date date NOT NULL,
  outcome       text NOT NULL CHECK (outcome IN ('independent','hints','struggling')),
  notes         text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS revision_history_user ON revision_history (user_id, revision_date);
-- One row per question practised per day, so repeated clicks cannot inflate activity
CREATE TABLE IF NOT EXISTS daily_activity (
  id            int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       int NOT NULL REFERENCES users ON DELETE CASCADE,
  question_id   int NOT NULL REFERENCES questions,
  activity_date date NOT NULL,
  UNIQUE (user_id, activity_date, question_id)
);
