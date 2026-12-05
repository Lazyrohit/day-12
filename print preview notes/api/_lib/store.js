/**
 * Shared data store for the Vercel functions and the local dev server.
 * Uses Neon PostgreSQL when DATABASE_URL is configured; otherwise runs a
 * clearly-labelled in-memory demonstration store so the whole site works
 * out of the box with zero configuration.
 */
import { getDemoIssues, computeStats, ISSUE_ORDER, PAPER_SIZES } from '../../js/data.js';

// Legacy endpoints are demonstration-only. The real database is used by
// api/log-print-issue.js and api/print-issue-metrics.js via api/_lib/neon.js.
const DATABASE_URL = null;
export const hasDatabase = false;

let sqlPromise = null;
async function getSql() {
  if (!DATABASE_URL) return null;
  if (!sqlPromise) {
    sqlPromise = import('@neondatabase/serverless')
      .then(({ neon }) => neon(DATABASE_URL))
      .catch((error) => { console.error('Neon client failed to load:', error); return null; });
  }
  return sqlPromise;
}

// In-memory demo state (seeded once per process).
const demoItems = getDemoIssues();
let counter = demoItems.length + 1;

function normalize(row) {
  return {
    id: String(row.id),
    paperSize: row.paperSize ?? row.paper_size ?? 'A4',
    issueType: row.issueType ?? row.issue_type ?? 'cutoff',
    severity: row.severity ?? 'medium',
    page: Number(row.page ?? 1),
    description: String(row.description ?? ''),
    reporterName: row.reporterName ?? row.reporter_name ?? null,
    reporterEmail: row.reporterEmail ?? row.reporter_email ?? null,
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt ?? row.created_at ?? new Date().toISOString()),
    source: 'db'
  };
}

export function validateIssue(payload = {}) {
  const paperSize = String(payload.paperSize || '').trim();
  const issueType = String(payload.issueType || '').trim();
  const severity = String(payload.severity || 'medium').trim();
  const page = Number(payload.page);
  const description = String(payload.description || '').trim();
  const reporterEmail = String(payload.reporterEmail || '').trim();

  if (!(paperSize in PAPER_SIZES)) return 'Select a valid paper size (A4 or Letter).';
  if (!ISSUE_ORDER.includes(issueType)) return 'Select a valid issue type.';
  if (!['low', 'medium', 'high'].includes(severity)) return 'Select a valid severity.';
  if (!Number.isInteger(page) || page < 1 || page > 50) return 'Page number must be between 1 and 50.';
  if (description.length < 12 || description.length > 600) return 'Description must be between 12 and 600 characters.';
  if (reporterEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reporterEmail)) return 'Enter a valid email address.';
  return null;
}

function cleanPayload(payload) {
  return {
    paperSize: String(payload.paperSize).trim(),
    issueType: String(payload.issueType).trim(),
    severity: String(payload.severity || 'medium').trim(),
    page: Number(payload.page),
    description: String(payload.description).trim().slice(0, 600),
    reporterName: String(payload.reporterName || '').trim().slice(0, 80) || null,
    reporterEmail: String(payload.reporterEmail || '').trim().slice(0, 120) || null
  };
}

/** @returns {Promise<{items: Array, source: 'db'|'demo'}>} */
export async function listIssues() {
  const sql = await getSql();
  if (!sql) return { items: [...demoItems], source: 'demo' };
  try {
    const rows = await sql`
      SELECT id,
             paper_size      AS "paperSize",
             issue_type      AS "issueType",
             severity,
             page,
             description,
             reporter_name   AS "reporterName",
             reporter_email  AS "reporterEmail",
             created_at      AS "createdAt"
      FROM issues
      ORDER BY created_at DESC
      LIMIT 200`;
    return { items: rows.map(normalize), source: 'db' };
  } catch (error) {
    console.error('Neon list failed, serving demo data:', error);
    return { items: [...demoItems], source: 'demo' };
  }
}

/** @returns {Promise<{ok: boolean, source: 'db'|'demo', issue: Object, persisted: boolean}>} */
export async function createIssue(payload) {
  const error = validateIssue(payload);
  if (error) return { ok: false, error };
  const data = cleanPayload(payload);
  const sql = await getSql();

  if (!sql) {
    const issue = {
      id: `DEMO-${String(counter++).padStart(3, '0')}`,
      ...data,
      createdAt: new Date().toISOString(),
      source: 'demo'
    };
    demoItems.unshift(issue);
    return { ok: true, source: 'demo', persisted: false, issue };
  }

  try {
    const rows = await sql`
      INSERT INTO issues (paper_size, issue_type, severity, page, description, reporter_name, reporter_email)
      VALUES (${data.paperSize}, ${data.issueType}, ${data.severity}, ${data.page}, ${data.description}, ${data.reporterName}, ${data.reporterEmail})
      RETURNING id,
                paper_size      AS "paperSize",
                issue_type      AS "issueType",
                severity,
                page,
                description,
                reporter_name   AS "reporterName",
                reporter_email  AS "reporterEmail",
                created_at      AS "createdAt"`;
    return { ok: true, source: 'db', persisted: true, issue: normalize(rows[0]) };
  } catch (error) {
    console.error('Neon insert failed:', error);
    const issue = {
      id: `FALLBACK-${Date.now().toString(36).toUpperCase()}`,
      ...data,
      createdAt: new Date().toISOString(),
      source: 'demo'
    };
    demoItems.unshift(issue);
    return { ok: true, source: 'demo', persisted: false, issue, warning: 'Database unavailable — saved for this session only.' };
  }
}

/** @returns {Promise<{source: 'db'|'demo', stats: Object}>} */
export async function getStats() {
  const sql = await getSql();
  if (!sql) return { source: 'demo', stats: computeStats(demoItems) };

  try {
    const [summary] = await sql`
      SELECT COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE issue_type = 'cutoff')::int AS cutoff,
             COUNT(*) FILTER (WHERE issue_type = 'blank')::int AS blank,
             COUNT(*) FILTER (WHERE issue_type = 'awkward')::int AS awkward,
             COUNT(*) FILTER (WHERE paper_size = 'A4')::int AS a4,
             COUNT(*) FILTER (WHERE paper_size = 'Letter')::int AS letter,
             COUNT(*) FILTER (WHERE severity = 'low')::int AS low,
             COUNT(*) FILTER (WHERE severity = 'medium')::int AS medium,
             COUNT(*) FILTER (WHERE severity = 'high')::int AS high
      FROM issues`;
    const trendRows = await sql`
      SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS key,
             COUNT(*)::int AS count
      FROM issues
      WHERE created_at >= (now() - interval '6 days')
      GROUP BY 1`;
    const trendMap = Object.fromEntries(trendRows.map((r) => [r.key, Number(r.count)]));
    const base = computeStats([]);
    const byType = { cutoff: Number(summary.cutoff), blank: Number(summary.blank), awkward: Number(summary.awkward) };
    const mostCommon = ISSUE_ORDER.reduce((best, t) => byType[t] > byType[best] ? t : best, ISSUE_ORDER[0]);
    return {
      source: 'db',
      stats: {
        total: Number(summary.total),
        byType,
        byPaper: { A4: Number(summary.a4), Letter: Number(summary.letter) },
        bySeverity: { low: Number(summary.low), medium: Number(summary.medium), high: Number(summary.high) },
        trend: base.trend.map((d) => ({ ...d, count: trendMap[d.key] || 0 })),
        mostCommon
      }
    };
  } catch (error) {
    console.error('Neon stats failed, serving demo data:', error);
    return { source: 'demo', stats: computeStats(demoItems) };
  }
}
