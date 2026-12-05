import { ISSUE_TYPES, ISSUE_ORDER, formatDate } from './data.js';
import { $, $$, initHeader, initReveal, PaperPreview, reducedMotion } from './ui.js';

initHeader();
initReveal();

const cards = $$('[data-issue-card]');
const stageWrap = $('.issue-demo__stage');
const titleEl = $('[data-issue-title]');
const textEl = $('[data-issue-text]');
const listEl = $('[data-issue-list]');
const fixEl = $('[data-issue-fix]');
const reportLink = $('[data-issue-report-link]');
const compare = $('.compare');
const range = $('[data-compare-range]');
const counter = $('[data-demo-counter]');
const prevBtn = $('[data-demo-prev]');
const nextBtn = $('[data-demo-next]');
const resetBtn = $('[data-compare-reset]');

const beforeRoot = $('#issueBeforePaper');
const afterRoot = $('#issueAfterPaper');
if (!beforeRoot || !afterRoot) {
  // Nothing to initialise on this page.
} else {
  const before = new PaperPreview(beforeRoot, { size: 'A4', variant: 'cutoff' });
  const after = new PaperPreview(afterRoot, { size: 'A4', variant: 'clean' });

  let active = 'cutoff';
  let page = 0;

  const syncPage = () => {
    before.setPage(page);
    after.setPage(Math.min(page, after.pageCount - 1));
    if (counter) counter.textContent = `Page ${page + 1} of ${before.pageCount}`;
    if (prevBtn) prevBtn.disabled = page === 0;
    if (nextBtn) nextBtn.disabled = page >= before.pageCount - 1;
  };

  const paintDetail = () => {
    const info = ISSUE_TYPES[active];
    if (titleEl) titleEl.textContent = info.label;
    if (textEl) textEl.textContent = info.detail;
    if (listEl) listEl.innerHTML = info.bullets.map((b) => `<li><span>${b}</span></li>`).join('');
    if (fixEl) fixEl.innerHTML = `<strong>The correction</strong>${info.fix}`;
    if (reportLink) reportLink.href = `log-issue.html?issue=${active}&paper=A4`;
    cards.forEach((card) => {
      const on = card.dataset.issueCard === active;
      card.classList.toggle('is-active', on);
      card.setAttribute('aria-pressed', String(on));
    });
  };

  const select = (type, { animate = true } = {}) => {
    if (!ISSUE_TYPES[type]) return;
    active = type;
    page = 0;
    const apply = () => {
      before.setVariant(type);
      after.setVariant('clean');
      syncPage();
      paintDetail();
      if (type === 'cutoff') {
        before.showCutline(true);
        if (!reducedMotion()) before.cut();
      } else {
        before.showCutline(false);
      }
    };
    if (animate && stageWrap && !reducedMotion()) {
      stageWrap.classList.add('is-switching');
      window.setTimeout(() => { apply(); stageWrap.classList.remove('is-switching'); }, 230);
    } else apply();
  };

  cards.forEach((card) => card.addEventListener('click', () => select(card.dataset.issueCard)));

  // Deep links from the homepage: print-issues.html#blank
  const hash = location.hash.replace('#', '');
  if (ISSUE_TYPES[hash]) select(hash, { animate: false });

  if (range && compare) {
    const update = () => compare.style.setProperty('--pos', `${range.value}%`);
    range.addEventListener('input', update);
    update();
    resetBtn?.addEventListener('click', () => { range.value = 50; update(); });
  }

  prevBtn?.addEventListener('click', () => { page -= 1; syncPage(); });
  nextBtn?.addEventListener('click', () => { page += 1; syncPage(); });

  paintDetail();
  syncPage();
  before.open();

  const dateEl = $('[data-demo-updated]');
  if (dateEl) dateEl.textContent = formatDate(new Date().toISOString());
}
