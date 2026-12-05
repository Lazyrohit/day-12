/**
 * Shared, DOM-free data for Print Preview Notes.
 * Imported by browser modules and by the Node/Vercel API functions.
 */

export const BASE_PAGE_WIDTH = 760;

export const PAPER_SIZES = {
  A4: {
    id: 'A4',
    label: 'A4',
    widthMm: 210,
    heightMm: 297,
    widthIn: 8.27,
    heightIn: 11.69,
    baseHeight: 1074,
    ratio: '210 : 297',
    note: 'Taller and narrower. More vertical room, less horizontal room.'
  },
  Letter: {
    id: 'Letter',
    label: 'Letter',
    widthMm: 215.9,
    heightMm: 279.4,
    widthIn: 8.5,
    heightIn: 11,
    baseHeight: 983,
    ratio: '8.5 : 11 in',
    note: 'Wider and shorter. More horizontal room, fewer lines per page.'
  }
};

export const ISSUE_TYPES = {
  cutoff: {
    id: 'cutoff',
    label: 'Cut-off text',
    short: 'Cut-off',
    icon: '✂',
    tag: 'CONTENT CLIPPED',
    summary: 'Text or content extends past the printable area and is clipped at the page boundary.',
    detail: 'A fixed-width heading, a long unbroken line, or an element positioned beyond the margin can slip outside the trim line. On screen the browser simply scrolls; on paper that content disappears without warning.',
    bullets: [
      'Heading runs past the right edge of the sheet',
      'Paragraph overflows the printable width',
      'A warning marker highlights the affected region'
    ],
    fix: 'Set a safe content width, allow long text to wrap, and keep a consistent inner margin. Re-check in print preview before exporting.'
  },
  blank: {
    id: 'blank',
    label: 'Blank page',
    short: 'Blank page',
    icon: '□',
    tag: 'EMPTY PAGE',
    summary: 'An unwanted blank page appears between real content pages.',
    detail: 'Page-break rules, forced clears, or accumulated spacing can push a tiny amount of content onto a new sheet — or create a page that contains nothing at all. The result is wasted paper and a broken reading flow.',
    bullets: [
      'Page navigation shows an unexpected extra page',
      'The middle sheet contains no visible content',
      'Content resumes on the following page'
    ],
    fix: 'Remove redundant page breaks, avoid trailing empty blocks, and control spacing at the end of sections with break-inside and spacing rules.'
  },
  awkward: {
    id: 'awkward',
    label: 'Awkward break',
    short: 'Awkward break',
    icon: '⇄',
    tag: 'POOR PAGINATION',
    summary: 'A heading, paragraph, image, or table splits across pages in an unpleasant way.',
    detail: 'A heading can be stranded at the bottom of a page, a paragraph can be cut mid-thought, and a table can lose its header row. The information is all present, but the reading rhythm is broken.',
    bullets: [
      'Heading is orphaned at the bottom of page one',
      'A paragraph continues across the page boundary',
      'The table loses its relationship to its section'
    ],
    fix: 'Keep headings with the following block, avoid splitting rows, and insert a deliberate break before a section that needs a clean start.'
  }
};

export const ISSUE_ORDER = ['cutoff', 'blank', 'awkward'];

/** Demo reports used when no Neon database is connected. */
export function getDemoIssues() {
  const now = Date.now();
  const day = 86400000;
  const rows = [
    ['A4', 'cutoff', 'high', 1, 'Hero heading is clipped on the right edge when the sidebar is visible.', 'Maya R.', 0.3],
    ['Letter', 'awkward', 'medium', 2, 'The checklist heading sits alone at the bottom of page two.', null, 1.1],
    ['A4', 'blank', 'low', 2, 'An empty page appears between the case study and the appendix.', 'Devon K.', 2.2],
    ['Letter', 'cutoff', 'medium', 1, 'The caption table runs past the printable width on Letter.', null, 3.0],
    ['A4', 'awkward', 'high', 3, 'The results table splits and loses its header row on the next page.', 'Priya S.', 3.8],
    ['Letter', 'blank', 'medium', 1, 'A trailing spacer div creates a second, empty sheet.', null, 4.6],
    ['A4', 'cutoff', 'high', 1, 'Long section title does not wrap and disappears at the trim line.', 'Jonas W.', 5.4],
    ['Letter', 'awkward', 'low', 2, 'Pull quote is separated from the paragraph it belongs to.', null, 6.1],
    ['A4', 'blank', 'low', 4, 'Page four is blank after exporting the revised layout.', 'Lena F.', 6.8],
    ['Letter', 'cutoff', 'medium', 1, 'Image caption extends beyond the right margin.', null, 7.6],
    ['A4', 'awkward', 'medium', 2, 'Two-line paragraph breaks awkwardly across the fold.', 'Chris A.', 8.4],
    ['Letter', 'blank', 'high', 3, 'Blank page inserted between the figure and its reference list.', 'Ana M.', 9.2]
  ];
  return rows.map(([paperSize, issueType, severity, page, description, reporterName, daysAgo], i) => ({
    id: `DEMO-${String(rows.length - i).padStart(3, '0')}`,
    paperSize,
    issueType,
    severity,
    page,
    description,
    reporterName,
    createdAt: new Date(now - daysAgo * day).toISOString(),
    source: 'demo'
  }));
}

export function formatDate(iso, withTime = false) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function getPageCount(variant) {
  return variant === 'blank' ? 3 : 2;
}

/** Derive dashboard statistics from a list of reports (shared by client + API). */
export function computeStats(items = []) {
  const byType = Object.fromEntries(ISSUE_ORDER.map((t) => [t, 0]));
  const byPaper = Object.fromEntries(Object.keys(PAPER_SIZES).map((p) => [p, 0]));
  const bySeverity = { low: 0, medium: 0, high: 0 };
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (6 - i));
    return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2), count: 0 };
  });
  const dayMap = Object.fromEntries(days.map((d) => [d.key, d]));

  items.forEach((item) => {
    if (item.issueType in byType) byType[item.issueType] += 1;
    if (item.paperSize in byPaper) byPaper[item.paperSize] += 1;
    if (item.severity in bySeverity) bySeverity[item.severity] += 1;
    const key = String(item.createdAt || '').slice(0, 10);
    if (dayMap[key]) dayMap[key].count += 1;
  });

  const mostCommon = ISSUE_ORDER.reduce((best, t) => byType[t] > byType[best] ? t : best, ISSUE_ORDER[0]);
  return {
    total: items.length,
    byType,
    byPaper,
    bySeverity,
    trend: days,
    mostCommon,
    recent: items.slice(0, 8)
  };
}

function docFoot(page, total) {
  return `<div class="doc-foot"><span>PRINT PREVIEW NOTES · DEMONSTRATION</span><span>${String(page).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span></div>`;
}

function tableBlock() {
  return `<table class="doc-table">
    <thead><tr><th>Format</th><th>Width</th><th>Height</th><th>Use</th></tr></thead>
    <tbody>
      <tr><td>A4</td><td>210 mm</td><td>297 mm</td><td>Reports</td></tr>
      <tr><td>Letter</td><td>215.9 mm</td><td>279.4 mm</td><td>Office</td></tr>
      <tr><td>A5</td><td>148 mm</td><td>210 mm</td><td>Booklets</td></tr>
    </tbody>
  </table>`;
}

function pageOneHtml(variant, total) {
  const cutoff = variant === 'cutoff';
  const awkward = variant === 'awkward';
  const overflowP = cutoff
    ? `<p class="doc-p doc-p--overflow">This paragraph continues well past the safe area and is cut at the trim line, leaving the final clause unreadable in the printed version.</p>`
    : '';
  const titleClass = cutoff ? 'doc-h1 doc-h1--cutoff' : 'doc-h1';
  const tail = awkward
    ? `<div class="orphan-heading">A practical checklist</div>
       <p class="doc-p doc-p--split">The final considerations for this section begin here and continue on the following sheet, away from their heading.</p>
       <span class="issue-mark issue-mark--orphan">Orphan heading</span>`
    : `<h2 class="doc-h2">Why the page still matters</h2>
       <p class="doc-p">Paper has no scrollbar. Every decision about spacing and hierarchy becomes permanent the moment ink meets fibre. A quiet page makes the argument easy to follow; a crowded one asks the reader to work.</p>
       ${tableBlock()}`;
  const marks = cutoff
    ? `<span class="issue-mark issue-mark--right">Text beyond trim</span><span class="issue-mark issue-mark--para">Overflow</span>`
    : '';

  return `
    <div class="doc-kicker">Field Notes / Design Systems / 04</div>
    <h1 class="${titleClass}">The Quiet Architecture of Print</h1>
    <div class="doc-byline">By Studio Notes · Revised for press</div>
    <p class="doc-lead">A page is a contract between an author and a reader. What looks effortless on a screen must still survive margins, ink, and an unforgiving trim line.</p>
    <p class="doc-p">When a document moves from browser to paper, the flexible rules of the web give way to a fixed rectangle. Type reflows, images shift, and a perfectly balanced layout can suddenly feel cramped.</p>
    ${overflowP}
    <figure class="doc-figure">
      <img src="/assets/sample-figure.svg" alt="Illustration of a composed printed page with balanced type and image">
      <figcaption>Fig. 1 — A composed page balances type, image, and air.</figcaption>
    </figure>
    ${tail}
    ${marks}
    ${docFoot(1, total)}`;
}

function pageTwoHtml(variant, total, pageNumber) {
  const awkward = variant === 'awkward';
  const lead = awkward
    ? `<span class="split-note">Continued from previous page</span>
       <p class="doc-p doc-p--split">…and ends several lines later, leaving a single idea split across two sheets.</p>
       <span class="issue-mark issue-mark--split">Paragraph split</span>`
    : `<p class="doc-p">Margins are not empty space; they are the frame that gives a document its rhythm. When a page is designed for paper, the white space does as much work as the type itself.</p>`;

  return `
    <h2 class="doc-h2">Spacing as a system</h2>
    ${lead}
    <p class="doc-p">A small change in page height can push a heading away from the paragraph it introduces. Keeping related blocks together is the simplest way to preserve the author's intent.</p>
    <blockquote class="doc-quote">A good page break is one the reader never notices.</blockquote>
    <p class="doc-p">Print preview is where those decisions become visible. It turns a scrolling document into a sequence of fixed sheets, each with its own boundaries.</p>
    <h3 class="doc-h3">A practical checklist</h3>
    <ol class="doc-list">
      <li>Check the trim line and keep text inside the safe area.</li>
      <li>Keep headings attached to the paragraph that follows.</li>
      <li>Remove unwanted breaks and trailing empty blocks.</li>
      <li>Compare A4 and Letter before the final export.</li>
    </ol>
    ${docFoot(pageNumber, total)}`;
}

function blankPageHtml(total) {
  return `
    <div class="blank-page">
      <div>
        <div class="blank-page__ghost"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="blank-page__label">This page was intentionally left blank</div>
      </div>
    </div>
    <span class="issue-mark issue-mark--blank">Unexpected blank page</span>
    ${docFoot(2, total)}`;
}

/**
 * Render one page of the shared fictional sample document.
 * @param {number} index zero-based page index
 * @param {string} variant 'clean' | 'cutoff' | 'blank' | 'awkward'
 * @param {string} size 'A4' | 'Letter' (reserved for future layout tuning)
 */
export function renderDocPage(index = 0, variant = 'clean', size = 'A4') {
  const total = getPageCount(variant);
  if (variant === 'blank' && index === 1) return blankPageHtml(total);
  if (index === 0) return pageOneHtml(variant, total);
  if (index === 1) return pageTwoHtml(variant, total, variant === 'blank' ? 3 : 2);
  return pageTwoHtml(variant, total, index + 1);
}
