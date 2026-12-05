import { getSql, withDbRetry } from './_lib/neon.js';

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.end(JSON.stringify(payload));
}

/** Vercel serverless function — GET /api/print-issue-metrics */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(res, 405, { ok: false, error: 'Method not allowed.' });
  }

  try {
    const sql = await getSql();

    const totalRows = await withDbRetry(() => sql`
      SELECT COUNT(*)::int AS total_saved_entries
      FROM print_preview_notes`);

    const perPaperRows = await withDbRetry(() => sql`
      SELECT paper_size, COUNT(*)::int AS issue_count
      FROM print_preview_notes
      GROUP BY paper_size
      ORDER BY paper_size`);

    const mostReportedRows = await withDbRetry(() => sql`
      WITH issue_counts AS (
        SELECT paper_size, issue_type, COUNT(*)::int AS issue_count
        FROM print_preview_notes
        GROUP BY paper_size, issue_type
      ), ranked AS (
        SELECT paper_size, issue_type, issue_count,
               RANK() OVER (PARTITION BY paper_size ORDER BY issue_count DESC) AS issue_rank
        FROM issue_counts
      )
      SELECT paper_size, issue_type, issue_count
      FROM ranked
      WHERE issue_rank = 1
      ORDER BY paper_size, issue_type`);

    return json(res, 200, {
      ok: true,
      source: 'db',
      metrics: {
        totalSavedEntries: Number(totalRows[0].total_saved_entries),
        perPaperSize: perPaperRows.map((row) => ({
          paperSize: String(row.paper_size),
          issueCount: Number(row.issue_count)
        })),
        mostReportedPerPaperSize: mostReportedRows.map((row) => ({
          paperSize: String(row.paper_size),
          issueType: String(row.issue_type),
          issueCount: Number(row.issue_count)
        }))
      }
    });
  } catch (error) {
    console.error('Could not compute print issue metrics:', error.message);
    return json(res, 503, { ok: false, error: 'Database unavailable. Please try again.' });
  }
}
