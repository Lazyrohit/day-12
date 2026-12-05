import { PAPER_SIZES } from './data.js';
import { $, $$, initHeader, initReveal, PaperPreview, toast } from './ui.js';

initHeader();
initReveal();

const root = $('#heroPaper');
if (root) {
  const preview = new PaperPreview(root, { size: 'A4', variant: 'clean' });
  const sizeButtons = $$('[data-hero-size]');
  const labels = $$('[data-hero-label]');
  const dimChip = $('[data-hero-dimensions]');
  const statusChip = $('[data-hero-status]');
  let issueMode = false;

  const updateChrome = () => {
    const state = preview.getState();
    const fmt = PAPER_SIZES[state.size];
    sizeButtons.forEach((btn) => {
      const active = btn.dataset.heroSize === state.size;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    labels.forEach((el) => el.classList.toggle('is-active', el.dataset.heroLabel === state.size));
    if (dimChip) dimChip.textContent = `${state.size} · ${fmt.widthMm} × ${fmt.heightMm} mm`;
    if (statusChip) {
      statusChip.className = `chip ${issueMode ? 'chip--warn' : 'chip--ok'}`;
      statusChip.innerHTML = `<span class="chip__dot"></span>${issueMode ? '1 issue flagged' : 'No issues detected'}`;
    }
  };

  sizeButtons.forEach((btn) => btn.addEventListener('click', () => {
    preview.setSize(btn.dataset.heroSize, { animate: true });
    updateChrome();
  }));

  const issueBtn = $('[data-hero-issue]');
  issueBtn?.addEventListener('click', () => {
    issueMode = !issueMode;
    preview.setVariant(issueMode ? 'cutoff' : 'clean', { animate: true });
    if (issueMode) preview.cut();
    updateChrome();
    toast(issueMode ? 'Cut-off text highlighted in the sample document.' : 'Corrected preview restored.', issueMode ? 'error' : 'success');
  });

  preview.opts.onChange = updateChrome;
  updateChrome();
  window.setTimeout(() => preview.open(), 260);
}
