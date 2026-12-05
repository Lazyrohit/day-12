import { getStats } from './_lib/store.js';

/** Vercel serverless function — GET /api/stats */
export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.statusCode = 405;
    return res.end(JSON.stringify({ ok: false, error: 'Method not allowed.' }));
  }

  try {
    const result = await getStats();
    res.statusCode = 200;
    return res.end(JSON.stringify({ ok: true, ...result }));
  } catch (error) {
    console.error('stats handler failed:', error);
    res.statusCode = 500;
    return res.end(JSON.stringify({ ok: false, error: 'Internal server error.' }));
  }
}
