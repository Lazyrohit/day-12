/** Real-database API tests for the print issue endpoints. */
const BASE = process.env.BASE_URL || 'http://localhost:3000';
let failures = 0;

function check(name, condition, detail = '') {
  if (condition) console.log(`  PASS  ${name}`);
  else { console.error(`  FAIL  ${name}${detail ? ' — ' + detail : ''}`); failures++; }
}

async function post(payload) {
  const res = await fetch(`${BASE}/api/log-print-issue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  let body; try { body = await res.json(); } catch { body = {}; }
  return { status: res.status, body };
}

const valid = [
  { paperSize: 'A4', issueType: 'Cut-off text' },
  { paperSize: 'Letter', issueType: 'Blank page' },
  { paperSize: 'A4', issueType: 'Awkward break' }
];

for (const payload of valid) {
  const r = await post(payload);
  check(`Save ${payload.paperSize} + ${payload.issueType}`,
    r.status === 201 && r.body.saved === true && Number.isFinite(Number(r.body.id)) && r.body.paperSize === payload.paperSize && r.body.issueType === payload.issueType,
    JSON.stringify(r.body));
}

const invalid = [
  ['A3 + Cut-off text', { paperSize: 'A3', issueType: 'Cut-off text' }],
  ['Invalid issue type', { paperSize: 'A4', issueType: 'Misaligned margins' }],
  ['Missing paper size', { issueType: 'Blank page' }],
  ['Missing issue type', { paperSize: 'Letter' }],
  ['Empty body', {}]
];
for (const [name, payload] of invalid) {
  const r = await post(payload);
  check(`Reject ${name}`, r.status === 400 && r.body.ok === false, JSON.stringify(r.body));
}

const metricsRes = await fetch(`${BASE}/api/print-issue-metrics`);
const metricsBody = await metricsRes.json();
const m = metricsBody.metrics || {};
check('GET /api/print-issue-metrics uses database', metricsRes.status === 200 && metricsBody.source === 'db');
check('KPI 1 total saved entries is real', Number.isFinite(m.totalSavedEntries) && m.totalSavedEntries >= 3, JSON.stringify(m));
check('KPI 2 separate A4 and Letter counts', Array.isArray(m.perPaperSize) && m.perPaperSize.some(x => x.paperSize === 'A4' && x.issueCount >= 2) && m.perPaperSize.some(x => x.paperSize === 'Letter' && x.issueCount >= 1), JSON.stringify(m.perPaperSize));
check('KPI 3 most reported per paper size', Array.isArray(m.mostReportedPerPaperSize) && m.mostReportedPerPaperSize.length >= 2 && m.mostReportedPerPaperSize.every(x => x.issueType && x.issueCount > 0), JSON.stringify(m.mostReportedPerPaperSize));

const entriesRes = await fetch(`${BASE}/api/log-print-issue`);
const entriesBody = await entriesRes.json();
check('GET /api/log-print-issue returns saved entries', entriesRes.status === 200 && Array.isArray(entriesBody.entries) && entriesBody.entries.length >= 3, JSON.stringify(entriesBody).slice(0, 160));

console.log(failures === 0 ? '\nDatabase API tests passed.' : `\n${failures} database API test(s) failed.`);
process.exitCode = failures ? 1 : 0;
