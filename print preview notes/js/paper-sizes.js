import { PAPER_SIZES } from './data.js';
import { $, $$, initHeader, initReveal, PaperPreview } from './ui.js';

initHeader();
initReveal();

const focusRoot = $('#focusPaper');
if (focusRoot) {
  const preview = new PaperPreview(focusRoot, { size: 'A4', variant: 'clean' });
  const buttons = $$('[data-size-choice]');
  const columns = $$('[data-size-column]');
  const name = $('[data-dim-name]');
  const metric = $('[data-dim-metric]');
  const sub = $('[data-dim-sub]');
  const ratioChip = $('[data-dim-ratio]');
  const caption = $('[data-size-caption]');
  const prevBtn = $('[data-size-prev]');
  const nextBtn = $('[data-size-next]');

  const paint = () => {
    const state = preview.getState();
    const fmt = PAPER_SIZES[state.size];
    buttons.forEach((btn) => {
      const active = btn.dataset.sizeChoice === state.size;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    columns.forEach((col) => col.classList.toggle('is-selected', col.dataset.sizeColumn === state.size));
    if (name) name.textContent = fmt.label;
    if (metric) metric.textContent = `${fmt.widthMm} × ${fmt.heightMm} mm`;
    if (sub) sub.textContent = `${fmt.widthIn} × ${fmt.heightIn} in · ${fmt.note}`;
    if (ratioChip) ratioChip.textContent = fmt.ratio;
    if (caption) caption.innerHTML = `<strong>Format:</strong> ${fmt.label} <span class="sep">/</span> <strong>Page:</strong> ${state.page + 1} of ${state.pageCount} <span class="sep">/</span> Demonstration only`;
    if (prevBtn) prevBtn.disabled = state.page === 0;
    if (nextBtn) nextBtn.disabled = state.page >= state.pageCount - 1;
  };

  buttons.forEach((btn) => btn.addEventListener('click', () => {
    preview.setSize(btn.dataset.sizeChoice, { animate: true });
    paint();
  }));
  prevBtn?.addEventListener('click', () => { preview.prevPage(); paint(); });
  nextBtn?.addEventListener('click', () => { preview.nextPage(); paint(); });
  columns.forEach((col) => col.addEventListener('click', () => {
    preview.setSize(col.dataset.sizeColumn, { animate: true });
    paint();
  }));

  preview.opts.onChange = paint;
  paint();
  preview.open();
}

// Both formats use the exact same sample document for a fair comparison.
['a4Paper', 'letterPaper'].forEach((id) => {
  const el = $(`#${id}`);
  if (el) new PaperPreview(el, { size: id === 'a4Paper' ? 'A4' : 'Letter', variant: 'clean' });
});
