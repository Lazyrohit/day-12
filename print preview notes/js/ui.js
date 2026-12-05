/** Shared UI runtime: navigation, paper preview engine, notifications. */
import { BASE_PAGE_WIDTH, PAPER_SIZES, getPageCount, ISSUE_TYPES, renderDocPage } from './data.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --------------------------------------------------------------------------
   Header / navigation
   -------------------------------------------------------------------------- */
export function initHeader() {
  const header = $('.site-header');
  const toggle = $('.nav-toggle');
  const nav = $('#site-nav');
  if (!header || !toggle || !nav) return;

  const links = $$('.nav-link', nav);
  nav.inert = true;
  const isOpen = () => header.classList.contains('menu-open');

  const setOpen = (open) => {
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    nav.setAttribute('aria-hidden', String(!open));
    nav.inert = !open;
    if (open) window.setTimeout(() => links[0]?.focus(), 60);
  };

  toggle.addEventListener('click', (event) => {
    event.stopPropagation();
    setOpen(!isOpen());
  });

  nav.addEventListener('click', (event) => {
    if (event.target.closest('.nav-link')) setOpen(false);
  });

  document.addEventListener('click', (event) => {
    if (isOpen() && !header.contains(event.target)) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      setOpen(false);
      toggle.focus();
      return;
    }
    const idx = links.indexOf(document.activeElement);
    if (idx < 0) return;
    if (['ArrowDown', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      links[(idx + 1) % links.length].focus();
    } else if (['ArrowUp', 'ArrowLeft'].includes(event.key)) {
      event.preventDefault();
      links[(idx - 1 + links.length) % links.length].focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      links[0].focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      links[links.length - 1].focus();
    }
  });

  const current = document.body.dataset.page;
  links.forEach((link) => {
    const active = link.dataset.nav === current;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
  });

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

/* --------------------------------------------------------------------------
   Scroll reveal (progressive enhancement — content stays visible without JS)
   -------------------------------------------------------------------------- */
export function initReveal() {
  const targets = $$('[data-reveal]');
  if (!targets.length || reducedMotion() || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-revealed'));
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  targets.forEach((el) => observer.observe(el));
}

/* --------------------------------------------------------------------------
   Toasts
   -------------------------------------------------------------------------- */
let toastRegion = null;
export function toast(message, type = 'info') {
  if (!toastRegion) {
    toastRegion = document.createElement('div');
    toastRegion.className = 'toast-region';
    toastRegion.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastRegion);
  }
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  const icon = type === 'error' ? '!' : type === 'success' ? '✓' : 'i';
  el.innerHTML = `<span class="toast__icon" aria-hidden="true">${icon}</span><span></span>`;
  el.lastElementChild.textContent = message;
  toastRegion.appendChild(el);
  window.setTimeout(() => {
    el.classList.add('is-leaving');
    window.setTimeout(() => el.remove(), 320);
  }, 4200);
}

/* --------------------------------------------------------------------------
   Paper preview engine
   -------------------------------------------------------------------------- */
export function paperMarkup() {
  return `
    <div class="paper-stage" data-stage data-size="A4" data-variant="clean">
      <div class="paper-stack" aria-hidden="true">
        <i class="stack-sheet stack-sheet--1"></i>
        <i class="stack-sheet stack-sheet--2"></i>
        <i class="stack-sheet stack-sheet--3"></i>
      </div>
      <div class="paper-viewport" data-viewport>
        <div class="paper-flipper" data-flipper>
          <article class="paper-page" data-page>
            <span class="paper-grain" aria-hidden="true"></span>
            <div class="doc" data-doc></div>
            <span class="cut-fold-line" aria-hidden="true"></span>
            <div class="boundary-overlay" aria-hidden="true"></div>
            <div class="guide guide--top" data-label="12 mm" aria-hidden="true"></div>
            <div class="guide guide--bottom" data-label="12 mm" aria-hidden="true"></div>
            <div class="guide guide--left" data-label="15 mm" aria-hidden="true"></div>
            <div class="guide guide--right" data-label="15 mm" aria-hidden="true"></div>
            <div class="paper-curl" aria-hidden="true"></div>
            <div class="page-badge" data-badge>Page 1 of 2</div>
            <div class="issue-tag" data-issue-tag></div>
          </article>
        </div>
      </div>
    </div>`;
}

export class PaperPreview {
  constructor(root, options = {}) {
    this.root = root;
    this.opts = options;
    root.innerHTML = paperMarkup();

    this.stage = $('[data-stage]', root);
    this.viewport = $('[data-viewport]', root);
    this.flipper = $('[data-flipper]', root);
    this.page = $('[data-page]', root);
    this.doc = $('[data-doc]', root);
    this.badge = $('[data-badge]', root);
    this.issueTag = $('[data-issue-tag]', root);

    this.size = PAPER_SIZES[options.size] ? options.size : 'A4';
    this.variant = options.variant || 'clean';
    this.pageIndex = 0;
    this.zoom = 1;
    this.pageCount = getPageCount(this.variant);

    this.render();
    this.layout();

    if ('ResizeObserver' in window) {
      this.observer = new ResizeObserver(() => this.layout());
      this.observer.observe(root);
    } else {
      window.addEventListener('resize', () => this.layout());
    }
  }

  getState() {
    return {
      size: this.size,
      variant: this.variant,
      page: this.pageIndex,
      pageCount: this.pageCount,
      zoom: this.zoom
    };
  }

  emit() { this.opts.onChange?.(this.getState()); }

  render() {
    const fmt = PAPER_SIZES[this.size];
    this.datasetSet('size', this.size);
    this.datasetSet('variant', this.variant);
    this.page.style.setProperty('--page-h', `${fmt.baseHeight}px`);
    this.doc.innerHTML = renderDocPage(this.pageIndex, this.variant, this.size);
    this.badge.textContent = `Page ${this.pageIndex + 1} of ${this.pageCount}`;
    this.issueTag.textContent = this.variant === 'clean' ? '' : ISSUE_TYPES[this.variant].tag;
  }

  datasetSet(key, value) { this.stage.dataset[key] = value; }

  layout() {
    const available = Math.max(220, this.root.clientWidth || 600);
    const scale = Math.min(1, available / BASE_PAGE_WIDTH) * this.zoom;
    const height = PAPER_SIZES[this.size].baseHeight;
    this.viewport.style.width = `${BASE_PAGE_WIDTH * scale}px`;
    this.viewport.style.height = `${height * scale}px`;
    this.page.style.setProperty('--scale', String(scale));
  }

  setSize(size, { animate = false, force = false } = {}) {
    if (!PAPER_SIZES[size]) return;
    if (size === this.size && !force) return;
    const apply = () => {
      this.size = size;
      this.pageCount = getPageCount(this.variant);
      this.pageIndex = Math.min(this.pageIndex, this.pageCount - 1);
      this.render();
      this.layout();
      this.emit();
    };
    if (animate && !reducedMotion()) {
      this.stage.classList.add('is-flipping');
      window.setTimeout(apply, 330);
      window.setTimeout(() => this.stage.classList.remove('is-flipping'), 820);
    } else {
      apply();
    }
  }

  setVariant(variant, { animate = false } = {}) {
    if (!ISSUE_TYPES[variant] && variant !== 'clean') return;
    const apply = () => {
      this.variant = variant;
      this.pageCount = getPageCount(variant);
      this.pageIndex = Math.min(this.pageIndex, this.pageCount - 1);
      this.render();
      this.layout();
      this.emit();
    };
    if (animate && !reducedMotion()) {
      this.stage.classList.add('is-switching');
      window.setTimeout(() => { apply(); this.stage.classList.remove('is-switching'); }, 220);
    } else apply();
  }

  setPage(index) {
    const next = Math.max(0, Math.min(this.pageCount - 1, index));
    if (next === this.pageIndex) return;
    this.pageIndex = next;
    this.render();
    this.emit();
  }
  nextPage() { this.setPage(this.pageIndex + 1); }
  prevPage() { this.setPage(this.pageIndex - 1); }

  setZoom(zoom) {
    this.zoom = Math.max(0.55, Math.min(1.6, Math.round(zoom * 100) / 100));
    this.layout();
    this.emit();
  }
  zoomIn() { this.setZoom(this.zoom + 0.1); }
  zoomOut() { this.setZoom(this.zoom - 0.1); }

  toggleGuides(force) {
    this.stage.classList.toggle('show-guides', force ?? !this.stage.classList.contains('show-guides'));
  }
  toggleBoundaries(force) {
    this.stage.classList.toggle('show-boundaries', force ?? !this.stage.classList.contains('show-boundaries'));
  }
  showCutline(force = true) { this.stage.classList.toggle('show-cutline', force); }

  open() {
    this.stage.classList.remove('is-opening');
    void this.stage.offsetWidth;
    this.stage.classList.add('is-opening');
    window.setTimeout(() => this.stage.classList.remove('is-opening'), 900);
  }
  cut() {
    this.stage.classList.remove('is-cutting');
    void this.stage.offsetWidth;
    this.stage.classList.add('is-cutting');
    window.setTimeout(() => this.stage.classList.remove('is-cutting'), 750);
  }

  reset({ size = 'A4', variant = 'clean' } = {}) {
    this.size = size;
    this.variant = variant;
    this.pageIndex = 0;
    this.zoom = 1;
    this.pageCount = getPageCount(variant);
    this.stage.classList.remove('show-guides', 'show-boundaries', 'show-cutline');
    this.render();
    this.layout();
    this.emit();
  }
}
