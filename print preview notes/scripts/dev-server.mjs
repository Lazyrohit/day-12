/**
 * Zero-dependency local development server.
 * Serves the static site and routes /api/* through the same Vercel handlers.
 * Run with: npm run dev
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 3000);

// Local development: load DATABASE_URL from .env (Vercel injects it itself).
const envPath = path.join(ROOT, '.env');
if (!process.env.VERCEL && fsSync.existsSync(envPath)) {
  for (const line of fsSync.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.sql': 'text/plain; charset=utf-8'
};

async function callHandler(handler, req, res) {
  return new Promise((resolve, reject) => {
    const mockRes = {
      statusCode: 200,
      headers: {},
      setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
      getHeader(key) { return this.headers[key.toLowerCase()]; },
      end(chunk) {
        resolve({
          status: this.statusCode,
          headers: this.headers,
          body: typeof chunk === 'string' ? chunk : Buffer.from(chunk || '').toString()
        });
      }
    };
    Promise.resolve(handler(req, mockRes)).catch(reject);
  });
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65536) throw new Error('Request body too large.');
    chunks.push(chunk);
  }
  if (!chunks.length) return undefined;
  const raw = Buffer.concat(chunks).toString('utf8');
  return (req.headers['content-type'] || '').includes('application/json') ? JSON.parse(raw) : raw;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  try {
    // Loopback-only local setup helper: writes the Neon URL to .env without
    // echoing it into logs. Never exposed by the Vercel functions.
    if (url.pathname === '/_setup/database-url' && req.method === 'POST' && !process.env.VERCEL) {
      const remote = req.socket?.remoteAddress || '';
      if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(remote)) {
        res.writeHead(403); return res.end(JSON.stringify({ ok: false, error: 'Forbidden' }));
      }
      const submitted = await readBody(req);
      const value = typeof submitted === 'object' && submitted !== null
        ? String(submitted.DATABASE_URL || '') : String(submitted || '');
      if (!/^postgresql:\/\//.test(value)) {
        res.writeHead(400); return res.end(JSON.stringify({ ok: false, error: 'Invalid connection string.' }));
      }
      const existing = fsSync.existsSync(envPath)
        ? fsSync.readFileSync(envPath, 'utf8').split(/\r?\n/).filter((line) => !/^\s*DATABASE_URL\s*=/.test(line))
        : [];
      fsSync.writeFileSync(envPath, [...existing.filter(Boolean), `DATABASE_URL=${value}`, ''].join('\n'), { mode: 0o600 });
      process.env.DATABASE_URL = value;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, configured: true }));
    }

    if (url.pathname.startsWith('/api/')) {
      let result;
      const body = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : undefined;
      const mockReq = { method: req.method, url: req.url, headers: req.headers, body };

      if (url.pathname === '/api/issues') {
        const { default: handler } = await import('../api/issues.js');
        result = await callHandler(handler, mockReq, res);
      } else if (url.pathname === '/api/stats') {
        const { default: handler } = await import('../api/stats.js');
        result = await callHandler(handler, mockReq, res);
      } else if (url.pathname === '/api/log-print-issue') {
        const { default: handler } = await import('../api/log-print-issue.js');
        result = await callHandler(handler, mockReq, res);
      } else if (url.pathname === '/api/print-issue-metrics') {
        const { default: handler } = await import('../api/print-issue-metrics.js');
        result = await callHandler(handler, mockReq, res);
      } else {
        result = { status: 404, headers: {}, body: JSON.stringify({ ok: false, error: 'Not found.' }) };
      }

      res.writeHead(result.status, { 'Content-Type': 'application/json; charset=utf-8', ...result.headers });
      return res.end(result.body);
    }

    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    // Pretty URLs -> .html
    if (!path.extname(pathname)) pathname += '.html';

    const filePath = path.resolve(ROOT, `.${pathname}`);
    if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
      res.writeHead(403); return res.end('Forbidden');
    }

    const data = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<h1>404 — Not found</h1><p><a href="/">Back to Print Preview Notes</a></p>');
    }
    console.error(error);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: error.message }));
  }
});

server.listen(PORT, () => {
  console.log(`\n  Print Preview Notes running at http://localhost:${PORT}`);
  console.log('  API routes: /api/log-print-issue (GET, POST), /api/print-issue-metrics (GET)');
  console.log('  Press Ctrl+C to stop.\n');
});
