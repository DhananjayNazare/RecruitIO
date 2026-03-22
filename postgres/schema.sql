-- ============================================================
--  RecruitIO Enterprise ATS  —  PostgreSQL Schema
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── Users ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  name        TEXT NOT NULL,
  email       TEXT UNIQUE NOT NULL,
  password    TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('admin','recruiter','hiring_manager','interviewer','candidate')),
  dept        TEXT,
  title       TEXT,
  active      BOOLEAN DEFAULT TRUE,
  avatar      TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── Jobs ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS jobs (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  title        TEXT NOT NULL,
  dept         TEXT,
  location     TEXT,
  type         TEXT DEFAULT 'Full-time',
  status       TEXT DEFAULT 'draft' CHECK (status IN ('draft','published','closed','archived')),
  salary       TEXT,
  description  TEXT,
  requirements TEXT,
  applicants   INTEGER DEFAULT 0,
  posted       DATE,
  manager_id   TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── Candidates ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS candidates (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  phone        TEXT,
  job_id       TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  stage        TEXT DEFAULT 'Applied' CHECK (stage IN ('Applied','Screening','Interview','Offer','Hired','Rejected')),
  score        INTEGER DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  source       TEXT DEFAULT 'Direct',
  applied      DATE DEFAULT CURRENT_DATE,
  avatar       TEXT,
  skills       JSONB DEFAULT '[]',
  notes        TEXT,
  linkedin     TEXT,
  portfolio    TEXT,
  cover_letter TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── Interviews ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS interviews (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  candidate_id  TEXT REFERENCES candidates(id) ON DELETE CASCADE,
  job_id        TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  type          TEXT DEFAULT 'Technical Screen',
  date          DATE,
  time          TEXT,
  duration      TEXT DEFAULT '60',
  interviewer   TEXT,
  interviewer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  status        TEXT DEFAULT 'Scheduled' CHECK (status IN ('Scheduled','Completed','Cancelled','No-show')),
  notes         TEXT,
  rating        INTEGER CHECK (rating >= 1 AND rating <= 5),
  recommendation TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── Offers ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS offers (
  id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  candidate_id   TEXT REFERENCES candidates(id) ON DELETE CASCADE,
  job_id         TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  salary         TEXT,
  equity         TEXT,
  bonus          TEXT,
  start_date     DATE,
  expiry_date    DATE,
  status         TEXT DEFAULT 'Pending' CHECK (status IN ('Pending','Accepted','Declined','Expired','Withdrawn')),
  notes          TEXT,
  created_by     TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ── Documents ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS documents (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  candidate_id TEXT REFERENCES candidates(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  type         TEXT DEFAULT 'other',
  size         INTEGER DEFAULT 0,
  status       TEXT DEFAULT 'uploaded' CHECK (status IN ('uploaded','reviewing','verified','rejected')),
  notes        TEXT,
  uploaded_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- ── Communications Log ───────────────────────────────────────
CREATE TABLE IF NOT EXISTS comms (
  id           TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  type         TEXT NOT NULL CHECK (type IN ('email','sms','call','reminder')),
  to_address   TEXT,
  subject      TEXT,
  body         TEXT,
  candidate_id TEXT REFERENCES candidates(id) ON DELETE SET NULL,
  sent_by      TEXT REFERENCES users(id) ON DELETE SET NULL,
  sent_at      TIMESTAMPTZ DEFAULT NOW(),
  status       TEXT DEFAULT 'delivered',
  meta         JSONB DEFAULT '{}'
);

-- ── Audit Log ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_log (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
  user_id    TEXT REFERENCES users(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  table_name TEXT,
  record_id  TEXT,
  detail     TEXT,
  ip_address TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Settings (single-row) ────────────────────────────────────
CREATE TABLE IF NOT EXISTS settings (
  id         INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  data       JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
INSERT INTO settings (id, data) VALUES (1, '{}') ON CONFLICT DO NOTHING;

-- ── Indexes ──────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_candidates_job    ON candidates(job_id);
CREATE INDEX IF NOT EXISTS idx_candidates_email  ON candidates(email);
CREATE INDEX IF NOT EXISTS idx_interviews_cand   ON interviews(candidate_id);
CREATE INDEX IF NOT EXISTS idx_interviews_date   ON interviews(date);
CREATE INDEX IF NOT EXISTS idx_offers_cand       ON offers(candidate_id);
CREATE INDEX IF NOT EXISTS idx_comms_cand        ON comms(candidate_id);
CREATE INDEX IF NOT EXISTS idx_audit_user        ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created     ON audit_log(created_at DESC);
