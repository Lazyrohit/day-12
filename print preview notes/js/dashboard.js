import { $, $$, initHeader, initReveal, toast } from './ui.js';
import { fetchPrintIssueMetrics, fetchPrintIssueEntries } from './api.js';

initHeader();
initReveal();

const kpiGrid = $('#kpiGrid');
const typeBars = $('#typeBars');
const donut = $('#paperDonut');
const donutLegend = $('#donutLegend');
const donutCenter = $('#donutCenter');
const trend = $('#trendChart');
const tableBody = $('#recentBody');
const emptyState = $('#emptyState');
const tableWrap = $('#tableWrap');
const notice = $('#dataNotice');
const badge = $('#dataBadge');
const updated = $('#lastUpdated');
const refreshBtn = $('#refreshBtn');

const LABELS = ['Cut-off text', 'Blank page', 'Awkward break'];
const TONES = { 'Cut-off text': 'bar-row__fill--warn', 'Blank page': 'bar-row__fill--navy', 'Awkward break': 'bar-row__fill--accent' };
const ISSUE_BADGE = { 'Cut-off text': 'cutoff', 'Blank page': 'blank', 'Awkward break': 'awkward' };

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[ch]));

function showNotice(message, kind = 'info') {
  if (!notice) return;
  notice.hidden = false;
  notice.className = `notice notice--${kind}`;
  notice.innerHTML = `<span class="notice__icon" aria-hidden="true">${kind === 'error' ? '!' : 'i'}</span><span>${escapeHtml(message)}</span>`;
}

function kpiCard(label, value, meta, tone = '', compact = false) {
  return `<article class="card kpi animate-in">
    <div class="kpi__label">${escapeHtml(label)}</div>
    <div class="kpi__value ${tone}${compact ? ' kpi__value--compact' : ''}">${escapeHtml(value)}</div>
    <div class="kpi__meta">${escapeHtml(meta)}</div>
  </article>`;
}

/** The three required KPIs come directly from /api/print-issue-metrics. */
function renderKpis(metrics) {
  if (!kpiGrid) return;
  const counts = Object.fromEntries((metrics.perPaperSize || []).map((x) => [x.paperSize, x.issueCount]));
  const a4 = counts.A4 || 0;
  const letter = counts.Letter || 0;
  const top = (metrics.mostReportedPerPaperSize || []).map((x) => `${x.paperSize}: ${x.issueType}`);

  kpiGrid.innerHTML = [
    kpiCard('Total Saved Entries', String(metrics.totalSavedEntries ?? 0), 'Confirmed rows in Neon', ''),
    kpiCard('Issue Reports Per Paper Size', `A4 ${a4} · Letter ${letter}`, 'Separate counts from the database', '', true),
    kpiCard('Most Reported Issue Per Paper Size', top.length ? top.join(' · ') : 'No entries yet', 'Rank 1 results, ties included', 'text-accent', true)
  ].join('');
}

function renderBars(entries) {
  if (!typeBars) return;
  const counts = Object.fromEntries(LABELS.map((label) => [label, 0]));
  entries.forEach((entry) => { if (entry.issueType in counts) counts[entry.issueType] += 1; });
  const max = Math.max(1, ...LABELS.map((label) => counts[label]));
  typeBars.innerHTML = LABELS.map((label) => `
    <div class="bar-row">
      <span class="bar-row__label">${label}</span>
      <div class="bar-row__track"><div class="bar-row__fill ${TONES[label]}" data-width="${Math.round(counts[label] / max * 100)}"></div></div>
      <span class="bar-row__value">${counts[label]}</span>
    </div>`).join('');
  requestAnimationFrame(() => $$('.bar-row__fill', typeBars).forEach((el) => { el.style.width = `${el.dataset.width}%`; }));
}

function renderDonut(metrics) {
  if (!donut) return;
  const counts = Object.fromEntries((metrics.perPaperSize || []).map((x) => [x.paperSize, x.issueCount]));
  const a4 = counts.A4 || 0;
  const letter = counts.Letter || 0;
  const total = a4 + letter;
  const a4Pct = total ? Math.round(a4 / total * 100) : 50;
  donut.style.background = `conic-gradient(var(--navy) 0 ${a4Pct}%, var(--warn) ${a4Pct}% 100%)`;
  if (donutCenter) donutCenter.innerHTML = `<b>${total}</b><span>saved</span>`;
  if (donutLegend) donutLegend.innerHTML = `
    <div class="donut-legend__row"><span class="donut-legend__swatch" style="background:var(--navy)"></span><span>A4 <strong>${a4}</strong></span></div>
    <div class="donut-legend__row"><span class="donut-legend__swatch" style="background:var(--warn)"></span><span>Letter <strong>${letter}</strong></span></div>`;
}

function renderTrend(entries) {
  if (!trend) return;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2), count: 0 };
  });
  const map = Object.fromEntries(days.map((d) => [d.key, d]));
  entries.forEach((entry) => {
    const key = String(entry.createdAt || '').slice(0, 10);
    if (map[key]) map[key].count += 1;
  });
  const max = Math.max(1, ...days.map((d) => d.count));
  trend.innerHTML = days.map((d) => `
    <div class="trend__col" title="${d.count} saved on ${d.key}">
      <div class="trend__bar" style="height:${Math.max(3, Math.round(d.count / max * 100))}%"></div>
      <span class="trend__label">${d.label}</span>
    </div>`).join('');
}

function renderTable(entries) {
  if (!tableBody) return;
  if (!entries.length) {
    if (tableWrap) tableWrap.hidden = true;
    if (emptyState) emptyState.hidden = false;
    return;
  }
  if (tableWrap) tableWrap.hidden = false;
  if (emptyState) emptyState.hidden = true;
  tableBody.innerHTML = entries.slice(0, 8).map((entry) => `
    <tr>
      <td class="data-table__id">#${escapeHtml(entry.id)}</td>
      <td>${escapeHtml(new Date(entry.createdAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }))}</td>
      <td><span class="badge badge--${escapeHtml(String(entry.paperSize).toLowerCase())}">${escapeHtml(entry.paperSize)}</span></td>
      <td><span class="badge badge--${escapeHtml(ISSUE_BADGE[entry.issueType] || 'awkward')}">${escapeHtml(entry.issueType)}</span></td>
    </tr>`).join('');
}

async function load() {
  if (refreshBtn) { refreshBtn.classList.add('is-busy'); refreshBtn.disabled = true; }
  if (kpiGrid) kpiGrid.innerHTML = kpiCard('Loading metrics…', '—', 'Reading the Neon database');
  try {
    const [metrics, entries] = await Promise.all([fetchPrintIssueMetrics(), fetchPrintIssueEntries()]);
    renderKpis(metrics);
    renderBars(entries);
    renderDonut(metrics);
    renderTrend(entries);
    renderTable(entries);
    badge?.classList.remove('live-dot--demo');
    if (metrics.totalSavedEntries === 0) showNotice('No reports saved yet. The dashboard will update as soon as an issue is logged.', 'info');
    else if (notice) notice.hidden = true;
    if (updated) updated.textContent = `Updated ${new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
  } catch (error) {
    if (kpiGrid) kpiGrid.innerHTML = kpiCard('Metrics unavailable', '!', 'Could not read the database', 'text-warn')
      + '<div style="grid-column:1/-1"><button class="btn btn--primary btn--sm" type="button" data-retry>Try again</button></div>';
    showNotice(error.message || 'Database unavailable. Please retry.', 'error');
    toast(error.message || 'Could not load dashboard data.', 'error');
  } finally {
    if (refreshBtn) { refreshBtn.classList.remove('is-busy'); refreshBtn.disabled = false; }
  }
}

refreshBtn?.addEventListener('click', () => load());
kpiGrid?.addEventListener('click', (event) => {
  if (event.target.closest('[data-retry]')) load();
});
load();
