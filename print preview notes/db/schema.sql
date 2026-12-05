-- Print Preview Notes — Neon PostgreSQL schema
-- Run this in the Neon SQL editor (or with psql) once per branch.

CREATE TABLE IF NOT EXISTS issues (
  id             BIGSERIAL PRIMARY KEY,
  paper_size     TEXT        NOT NULL CHECK (paper_size IN ('A4', 'Letter')),
  issue_type     TEXT        NOT NULL CHECK (issue_type IN ('cutoff', 'blank', 'awkward')),
  severity       TEXT        NOT NULL DEFAULT 'medium'
                             CHECK (severity IN ('low', 'medium', 'high')),
  page           INTEGER     NOT NULL DEFAULT 1 CHECK (page BETWEEN 1 AND 50),
  description    TEXT        NOT NULL CHECK (char_length(description) BETWEEN 12 AND 600),
  reporter_name  TEXT,
  reporter_email TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS issues_created_at_idx ON issues (created_at DESC);
CREATE INDEX IF NOT EXISTS issues_type_idx      ON issues (issue_type);
CREATE INDEX IF NOT EXISTS issues_paper_idx     ON issues (paper_size);

-- Optional sample rows for local visual testing of the dashboard.
-- INSERT INTO issues (paper_size, issue_type, severity, page, description)
-- VALUES
--   ('A4', 'cutoff', 'high', 1, 'The heading runs beyond the printable width.'),
--   ('Letter', 'awkward', 'medium', 2, 'The table loses its header across the break.'),
--   ('A4', 'blank', 'low', 2, 'An empty page appears after the figure section.');
