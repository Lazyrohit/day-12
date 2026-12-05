import { listIssues, createIssue } from './_lib/store.js';

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

/** Vercel serverless function — GET /api/issues, POST /api/issues */
export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const result = await listIssues();
      return send(res, 200, { ok: true, ...result });
    }

    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') {
        try { body = JSON.parse(body); }
        catch { return send(res, 400, { ok: false, error: 'Invalid JSON body.' }); }
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return send(res, 400, { ok: false, error: 'A JSON object is required.' });
      }
      const result = await createIssue(body);
      return send(res, result.ok ? 201 : 400, result);
    }

    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { ok: false, error: 'Method not allowed.' });
  } catch (error) {
    console.error('issues handler failed:', error);
    return send(res, 500, { ok: false, error: 'Internal server error.' });
  }
}
