import { PAPER_SIZES, ISSUE_TYPES } from './data.js';
import { $, $$, initHeader, initReveal, PaperPreview, toast } from './ui.js';

initHeader();
initReveal();

const root = $('#labPaper');
if (root) {
  const preview = new PaperPreview(root, { size: 'A4', variant: 'cutoff' });
  let selectedIssue = 'cutoff';
  let mode = 'issue';

  const sizeButtons = $$('[data-lab-size]');
  const modeButtons = $$('[data-lab-mode]');
  const issueSelect = $('[data-lab-issue]');
  const zoomValue = $('[data-zoom-value]');
  const pageCounter = $('[data-page-counter]');
  const prevBtn = $('[data-page-prev]');
  const nextBtn = $('[data-page-next]');
  const boundaryToggle = $('[data-toggle-boundaries]');
  const guideToggle = $('[data-toggle-guides]');
  const cutlineToggle = $('[data-toggle-cutline]');
  const info = {
    format: $('[data-lab-format]'),
    dims: $('[data-lab-dims]'),
    pages: $('[data-lab-pages]'),
    issue: $('[data-lab-issue-name]'),
    status: $('[data-lab-status]'),
    report: $('[data-lab-report]')
  };

  const effectiveVariant = () => mode === 'corrected' ? 'clean' : selectedIssue;

  const paint = () => {
    const state = preview.getState();
    const fmt = PAPER_SIZES[state.size];

    sizeButtons.forEach((btn) => {
      const on = btn.dataset.labSize === state.size;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    modeButtons.forEach((btn) => {
      const on = btn.dataset.labMode === mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    if (issueSelect) issueSelect.value = selectedIssue;

    if (zoomValue) zoomValue.textContent = `${Math.round(state.zoom * 100)}%`;
    if (pageCounter) pageCounter.textContent = `Page ${state.page + 1} of ${state.pageCount}`;
    if (prevBtn) prevBtn.disabled = state.page === 0;
    if (nextBtn) nextBtn.disabled = state.page >= state.pageCount - 1;

    if (info.format) info.format.textContent = fmt.label;
    if (info.dims) info.dims.textContent = `${fmt.widthMm} × ${fmt.heightMm} mm`;
    if (info.pages) info.pages.textContent = `${state.pageCount} sheets`;
    if (info.issue) info.issue.textContent = state.variant === 'clean' ? 'None — corrected' : ISSUE_TYPES[state.variant].label;
    if (info.status) {
      const ok = state.variant === 'clean';
      info.status.innerHTML = `<span class="chip__dot"></span>${ok ? 'Layout clear' : 'Issue visible'}`;
      info.status.className = `chip ${ok ? 'chip--ok' : 'chip--warn'}`;
    }
    if (info.report) info.report.href = `log-issue.html?issue=${selectedIssue}&paper=${state.size}`;
    if (boundaryToggle) boundaryToggle.checked = preview.stage.classList.contains('show-boundaries');
    if (guideToggle) guideToggle.checked = preview.stage.classList.contains('show-guides');
    if (cutlineToggle) cutlineToggle.checked = preview.stage.classList.contains('show-cutline');
  };

  const showVariant = () => preview.setVariant(effectiveVariant(), { animate: true });

  sizeButtons.forEach((btn) => btn.addEventListener('click', () => {
    preview.setSize(btn.dataset.labSize, { animate: true });
  }));

  modeButtons.forEach((btn) => btn.addEventListener('click', () => {
    const next = btn.dataset.labMode;
    if (next === mode) return;
    mode = next;
    showVariant();
  }));

  issueSelect?.addEventListener('change', () => {
    selectedIssue = issueSelect.value;
    if (mode === 'corrected') mode = 'issue';
    showVariant();
    toast(`${ISSUE_TYPES[selectedIssue].label} demonstration loaded.`);
  });

  $('[data-zoom-in]')?.addEventListener('click', () => preview.zoomIn());
  $('[data-zoom-out]')?.addEventListener('click', () => preview.zoomOut());
  $('[data-zoom-reset]')?.addEventListener('click', () => preview.setZoom(1));
  prevBtn?.addEventListener('click', () => preview.prevPage());
  nextBtn?.addEventListener('click', () => preview.nextPage());

  boundaryToggle?.addEventListener('change', () => preview.toggleBoundaries(boundaryToggle.checked));
  guideToggle?.addEventListener('change', () => preview.toggleGuides(guideToggle.checked));
  cutlineToggle?.addEventListener('change', () => preview.showCutline(cutlineToggle.checked));

  $('[data-show-issue]')?.addEventListener('click', () => {
    mode = 'issue';
    showVariant();
    preview.showCutline(selectedIssue === 'cutoff');
    preview.open();
  });
  $('[data-show-corrected]')?.addEventListener('click', () => {
    mode = 'corrected';
    showVariant();
    preview.showCutline(false);
    toast('Corrected layout restored.', 'success');
  });
  $('[data-reset-preview]')?.addEventListener('click', () => {
    preview.reset({ size: 'A4', variant: 'cutoff' });
    selectedIssue = 'cutoff';
    mode = 'issue';
    toast('Preview reset to A4 with cut-off text.');
  });

  document.addEventListener('keydown', (event) => {
    if (event.target.matches('input, select, textarea, button')) return;
    switch (event.key) {
      case 'ArrowRight': preview.nextPage(); break;
      case 'ArrowLeft': preview.prevPage(); break;
      case '+': case '=': preview.zoomIn(); break;
      case '-': preview.zoomOut(); break;
      case '0': preview.setZoom(1); break;
      case 'g': preview.toggleGuides(); break;
      case 'b': preview.toggleBoundaries(); break;
      default: return;
    }
    event.preventDefault();
  });

  preview.opts.onChange = paint;
  preview.toggleBoundaries(true);
  preview.toggleGuides(true);
  paint();
  window.setTimeout(() => preview.open(), 300);
}
