/** Browser-side API client with a transparent local fallback for demo mode. */
import { getDemoIssues, computeStats } from './data.js';
export { computeStats };

const LS_KEY = 'ppn_local_issues';

function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function writeLocal(issue) {
  try {
    const all = readLocal();
    all.push(issue);
    localStorage.setItem(LS_KEY, JSON.stringify(all.slice(-100)));
  } catch { /* storage disabled — the in-memory demo still works for this session */ }
}

function localIssue(payload) {
  return {
    id: `LOCAL-${Date.now().toString(36).toUpperCase()}`,
    paperSize: payload.paperSize,
    issueType: payload.issueType,
    severity: payload.severity || 'medium',
    page: Number(payload.page) || 1,
    description: payload.description,
    reporterName: payload.reporterName || null,
    createdAt: new Date().toISOString(),
    source: 'demo'
  };
}

const sorted = (items) => [...items].sort((a, b) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** GET requests retry briefly so a sleeping Neon compute can wake up. */
async function fetchWithRetry(url, options = {}, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(url, options);
      if (response.ok) return response;
      if (response.status < 500 && response.status !== 429) return response;
      lastError = new Error(`Server temporarily unavailable (${response.status})`);
    } catch (error) {
      lastError = error;
    }
    if (i < attempts - 1) await sleep(600 * (i + 1));
  }
  throw lastError || new Error('Request failed.');
}

/** GET /api/issues — returns { items, source } */
export async function fetchIssues() {
  try {
    const response = await fetch('/api/issues', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    const data = await response.json();
    const items = Array.isArray(data.items) ? data.items : [];
    const merged = data.source === 'demo' ? [...items, ...readLocal()] : items;
    return { items: sorted(merged), source: data.source || 'db', offline: false };
  } catch (error) {
    return { items: sorted([...getDemoIssues(), ...readLocal()]), source: 'demo', offline: true, error };
  }
}

/** POST /api/issues */
export async function submitIssue(payload) {
  const response = await fetch('/api/issues', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload)
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || `Could not save the report (${response.status}).`);
  }
  if (data.source === 'demo' || data.persisted === false) writeLocal(data.issue || localIssue(payload));
  return data;
}

/** POST /api/log-print-issue — real Neon write, confirmed by the server. */
export async function submitPrintIssue(payload) {
  const response = await fetch('/api/log-print-issue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ paperSize: payload.paperSize, issueType: payload.issueType })
  });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || `Could not save the report (${response.status}).`);
  }
  if (data.saved !== true || !data.id) {
    throw new Error('The server did not confirm a database write.');
  }
  return data;
}

/** GET /api/print-issue-metrics — the three dashboard KPIs from Neon. */
export async function fetchPrintIssueMetrics() {
  const response = await fetchWithRetry('/api/print-issue-metrics', { headers: { Accept: 'application/json' } });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || `Could not load metrics (${response.status}).`);
  }
  return data.metrics;
}

/** GET /api/log-print-issue — real saved entries for the dashboard table. */
export async function fetchPrintIssueEntries() {
  const response = await fetchWithRetry('/api/log-print-issue', { headers: { Accept: 'application/json' } });
  let data;
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok || data.ok === false) {
    throw new Error(data.error || `Could not load saved entries (${response.status}).`);
  }
  return Array.isArray(data.entries) ? data.entries : [];
}

/** GET /api/stats — uses the server aggregates in database mode. */
export async function fetchStats() {
  try {
    const response = await fetchWithRetry('/api/stats', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    const data = await response.json();
    if (data.source !== 'demo') return { ...data, offline: false };
  } catch { /* fall through to client-side aggregation */ }
  const issues = await fetchIssues();
  return { source: 'demo', stats: computeStats(issues.items), offline: issues.offline };
}
