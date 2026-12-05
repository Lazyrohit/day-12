-- Print Preview Notes — production table (Neon PostgreSQL)
-- Applied to the `print-preview-notes` Neon project, branch `main`, database `neondb`.

CREATE TABLE IF NOT EXISTS print_preview_notes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    paper_size text NOT NULL,
    issue_type text NOT NULL
);
