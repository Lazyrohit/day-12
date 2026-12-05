/** End-to-end smoke test against the local dev server. */
const BASE = process.env.BASE_URL || 'http://localhost:3000';
let failures = 0;

function check(name, condition, extra = '') {
  if (condition) console.log(`  PASS  ${name}`);
  else { console.error(`  FAIL  ${name}${extra ? ' — ' + extra : ''}`); failures++; }
}

const pages = [
  ['/', 'See Your Webpage'],
  ['/index.html', 'See Your Webpage'],
  ['/paper-sizes.html', 'Two sheets'],
  ['/print-issues.html', 'Three ways'],
  ['/preview-lab.html', 'print preview lab'],
  ['/log-issue.html', 'Found a Print Layout Problem'],
  ['/dashboard.html', 'Insights dashboard'],
  ['/paper-sizes', 'Two sheets'],
  ['/dashboard', 'Insights dashboard']
];

for (const [url, needle] of pages) {
  const res = await fetch(BASE + url);
  const html = await res.text();
  check(`GET ${url}`, res.status === 200 && html.includes(needle) && html.includes('/assets/favicon.svg'), `status ${res.status}`);
}

for (const asset of ['/assets/logo.svg', '/assets/favicon.svg', '/assets/sample-figure.svg', '/css/tokens.css', '/js/ui.js']) {
  const res = await fetch(BASE + asset);
  check(`GET ${asset}`, res.ok && (res.headers.get('content-type') || '').length > 0, `status ${res.status}`);
}

const before = await (await fetch(BASE + '/api/issues')).json();
check('GET /api/issues returns demo items', Array.isArray(before.items) && before.items.length > 0 && before.source === 'demo', JSON.stringify(before).slice(0, 120));

const bad = await fetch(BASE + '/api/issues', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ paperSize: 'A3', issueType: 'cutoff', page: 1, description: 'short' })
});
const badBody = await bad.json();
check('POST rejects invalid report', bad.status === 400 && bad.ok === false);

const good = await fetch(BASE + '/api/issues', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ paperSize: 'Letter', issueType: 'awkward', severity: 'high', page: 2, description: 'Smoke test report for the awkward break demo.', reporterName: 'Test' })
});
const goodBody = await good.json();
check('POST creates report', good.status === 201 && goodBody.ok === true && Boolean(goodBody.issue?.id), JSON.stringify(goodBody).slice(0, 120));

const after = await (await fetch(BASE + '/api/issues')).json();
check('New report appears in list', after.items.length === before.items.length + 1);

const stats = await (await fetch(BASE + '/api/stats')).json();
check('GET /api/stats returns aggregates', stats.stats?.total === after.items.length && stats.stats.byType.awkward >= 1, JSON.stringify(stats.stats?.byType));
check('Stats trend has seven days', stats.stats?.trend?.length === 7);

const wrongMethod = await fetch(BASE + '/api/stats', { method: 'POST' });
check('Stats rejects POST', wrongMethod.status === 405);

console.log(failures === 0 ? '\nSmoke test passed.' : `\n${failures} smoke test(s) failed.`);
process.exitCode = failures ? 1 : 0;
