# Print Preview Notes

A six-page print-preview field guide: compare A4 and Letter paper, see three common print-layout failures, inspect pages in an interactive lab, log real issue reports, and review live metrics.

The frontend was built with plain HTML, CSS and Vanilla JavaScript. Reports are stored in a **Neon PostgreSQL** database through **Vercel serverless functions**.

> The paper previews are demonstrations of a fictional sample document, not actual browser print output.

## Verified live website

**https://print-preview-notes.vercel.app**

Vercel project: `print-preview-notes` (team `lazy-8fa5`). Production deployment was verified with all six pages, both API endpoints, a real database write, and the live dashboard. The app is currently connected to the Neon database supplied by the project owner (US East region).

## Technologies

- HTML5, CSS3, Vanilla JavaScript (ES modules)
- Node.js dev server (zero dependencies for static serving)
- Neon PostgreSQL with `@neondatabase/serverless`
- Vercel serverless functions
- Git-friendly structure (`.gitignore`, `vercel.json`, `.env.example`)

## Folder structure

```
.
├── index.html                 # Home
├── paper-sizes.html           # A4 vs Letter comparison
├── print-issues.html          # Three issue demonstrations
├── preview-lab.html           # Interactive preview lab
├── log-issue.html             # Report form
├── dashboard.html             # Live metrics dashboard
├── assets/                    # Logo, favicon, illustration, paper texture
├── css/                       # Tokens, layout, components, pages, animations
├── js/                        # Shared data, API client, UI engine, page scripts
├── api/
│   ├── log-print-issue.js     # GET entries, POST validated report -> Neon
│   ├── print-issue-metrics.js # GET the three dashboard KPIs from Neon
│   ├── issues.js              # Legacy demo API kept for the lab/demo UI
│   ├── stats.js               # Legacy demo stats
│   └── _lib/                  # Neon connection, validation helpers, demo store
├── database/schema.sql        # Production table used in Neon
├── db/schema.sql              # Original demo schema (kept for reference)
├── scripts/
│   ├── dev-server.mjs         # Local static + API server, loads .env
│   ├── check.mjs              # Syntax and local-link integrity check
│   ├── smoke-test.mjs         # Local frontend/API smoke test
│   └── db-api-test.mjs        # Real-database API test
├── vercel.json                # Rewrites and asset cache headers
├── .env.example               # Empty DATABASE_URL template
└── .gitignore                 # Excludes .env, .env.local, node_modules
```

## Local setup

```bash
npm install
cp .env.example .env      # then paste your Neon pooled connection string
npm run dev               # http://localhost:3000
```

`npm run dev` loads `DATABASE_URL` from `.env` and routes `/api/*` through the same handlers that run on Vercel. The app works without a database for its demonstrations, but the report form and dashboard return a clear error if `DATABASE_URL` is missing.

## Neon database

- Connected database: `neondb` on a Neon pooled endpoint in `us-east-1` (provided by the project owner)
- Table: `print_preview_notes` (see `database/schema.sql`)
- Local setup/verification helpers: `node scripts/setup-db.mjs` applies the schema; `node scripts/verify-rows.mjs` prints saved rows

```sql
CREATE TABLE IF NOT EXISTS print_preview_notes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at timestamptz NOT NULL DEFAULT now(),
    paper_size text NOT NULL,
    issue_type text NOT NULL
);
```

The table was created in Neon and verified through `information_schema.columns`. The connection string is stored only in local `.env` and as a Vercel **Secret** environment variable; it is never exposed to browser JavaScript.

## Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `.env` (local), Vercel Secret (Production) | Neon pooled connection string, server-side only |

`.env` and `.env.local` are ignored by Git. `.env.example` intentionally has an empty value.

## API endpoints

| Endpoint | Method | Behaviour |
| --- | --- | --- |
| `/api/log-print-issue` | POST | Validates `paperSize` (A4 / Letter) and `issueType` (Cut-off text / Blank page / Awkward break), inserts exactly one row with parameterized SQL, returns the saved ID and details. A3 and unknown values return 400. Database failures return 503. |
| `/api/log-print-issue` | GET | Recent saved entries for the dashboard table. |
| `/api/print-issue-metrics` | GET | `totalSavedEntries`, `perPaperSize` counts, and `mostReportedPerPaperSize` using `RANK() OVER (PARTITION BY paper_size ...)` with all rank-1 ties. |
| `/api/issues`, `/api/stats` | GET/POST | Legacy demo endpoints used by the preview demonstrations. |

## Testing

```bash
npm run check             # JS syntax + all local HTML links/assets
node scripts/smoke-test.mjs    # pages, assets, legacy API routes
node scripts/db-api-test.mjs   # real Neon writes, validation rejections, KPIs
```

Browser-tested locally: six pages, navigation and hamburger menu, A4/Letter flip, lab controls (zoom, pages, overlays, issue switching), form validation, duplicate-click protection, success/error UI, dashboard KPIs, and no horizontal overflow at 375px.

Production was verified after switching to the new database by submitting a live report (`#1`), confirming its row directly in Neon, and seeing the dashboard update to one saved entry.

## Vercel deployment

The repository is linked to the existing Vercel project `print-preview-notes`. No build command is needed: static files are served from the project root and files in `api/` become serverless functions. `vercel.json` provides clean URL rewrites and asset caching.

Redeploy with:

```bash
npx vercel --prod
```

The live dashboard reads the same Neon database as the local application, so both environments share real report data.
