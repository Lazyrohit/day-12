import { getSql, serializeEntry, withDbRetry } from './_lib/neon.js';
import { normalizePrintIssue, ValidationError } from './_lib/print-issues.js';

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.end(JSON.stringify(payload));
}

/**
 * Vercel serverless function — /api/log-print-issue
 * GET  -> recent saved entries (used by the dashboard)
 * POST -> validate and insert exactly one report into print_preview_notes
 */
export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      const sql = await getSql();
      const rows = await withDbRetry(() => sql`
        SELECT id,
               created_at AS "createdAt",
               paper_size AS "paperSize",
               issue_type AS "issueType"
        FROM print_preview_notes
        ORDER BY created_at DESC, id DESC
        LIMIT 200`);
      return json(res, 200, { ok: true, source: 'db', entries: rows.map(serializeEntry) });
    } catch (error) {
      console.error('Could not read print_preview_notes:', error.message);
      return json(res, 503, { ok: false, error: 'Database unavailable. Please try again.' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return json(res, 405, { ok: false, error: 'Method not allowed.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); }
    catch { return json(res, 400, { ok: false, error: 'Invalid JSON body.' }); }
  }

  try {
    const { paperSize, issueType } = normalizePrintIssue(body);
    const sql = await getSql();
    const rows = await sql`
      INSERT INTO print_preview_notes (paper_size, issue_type)
      VALUES (${paperSize}, ${issueType})
      RETURNING id,
                created_at AS "createdAt",
                paper_size AS "paperSize",
                issue_type AS "issueType"`;
    const saved = serializeEntry(rows[0]);
    return json(res, 201, { ok: true, saved: true, source: 'db', ...saved });
  } catch (error) {
    if (error instanceof ValidationError) {
      return json(res, 400, { ok: false, error: error.message });
    }
    console.error('Could not save print layout issue:', error.message);
    return json(res, 503, { ok: false, error: 'Database unavailable. Please try again.' });
  }
}
