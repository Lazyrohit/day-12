import { PAPER_SIZES, ISSUE_TYPES } from './data.js';
import { $, $$, initHeader, initReveal, toast } from './ui.js';
import { submitPrintIssue } from './api.js';

initHeader();
initReveal();

const form = $('#issueForm');
if (form) {
  const params = new URLSearchParams(location.search);
  const preselect = (name, value, fallback) => {
    const input = form.querySelector(`input[name="${name}"][value="${value}"]`);
    if (input) input.checked = true;
    else form.querySelector(`input[name="${name}"][value="${fallback}"]`).checked = true;
  };
  preselect('paperSize', params.get('paper') || '', 'A4');
  preselect('issueType', params.get('issue') || '', 'cutoff');

  const paperGroup = $('#paperGroup');
  const issueGroup = $('#issueGroup');
  const description = form.elements.description;
  const charCount = $('#charCount');
  const pageInput = form.elements.page;
  const emailInput = form.elements.reporterEmail;
  const submitBtn = $('#submitBtn');
  const formError = $('#formError');
  const demoNotice = $('#demoNotice');
  const successPanel = $('#successPanel');
  const formPanel = $('#formPanel');
  const referenceId = $('#referenceId');
  const summary = {
    paper: $('[data-summary-paper]'),
    issue: $('[data-summary-issue]'),
    severity: $('[data-summary-severity]'),
    page: $('[data-summary-page]')
  };

  const setError = (field, message) => {
    const wrapper = field?.closest('.field') || field;
    if (!wrapper) return;
    wrapper.classList.toggle('has-error', Boolean(message));
    const slot = wrapper.querySelector('.field__error');
    if (slot) slot.textContent = message || '';
    if (field) field.setAttribute('aria-invalid', String(Boolean(message)));
  };

  const paintSummary = () => {
    const paper = form.querySelector('input[name="paperSize"]:checked')?.value || '—';
    const issue = form.querySelector('input[name="issueType"]:checked')?.value || '—';
    const severity = form.elements.severity.value || 'medium';
    if (summary.paper) summary.paper.textContent = paper === '—' ? 'Not selected' : `${paper} · ${PAPER_SIZES[paper].widthMm} × ${PAPER_SIZES[paper].heightMm} mm`;
    if (summary.issue) summary.issue.textContent = issue === '—' ? 'Not selected' : ISSUE_TYPES[issue].label;
    if (summary.severity) summary.severity.textContent = severity.charAt(0).toUpperCase() + severity.slice(1);
    if (summary.page) summary.page.textContent = pageInput.value || '1';
    if (charCount) {
      const len = description.value.length;
      charCount.textContent = `${len} / 600`;
      charCount.classList.toggle('text-warn', len > 540);
    }
  };

  form.addEventListener('input', (event) => {
    paintSummary();
    if (event.target === description) setError(description, '');
    if (event.target === emailInput) setError(emailInput, '');
    if (event.target === pageInput) setError(pageInput, '');
  });
  form.addEventListener('change', () => {
    setError(paperGroup, '');
    setError(issueGroup, '');
    paintSummary();
  });

  const validate = () => {
    let firstInvalid = null;
    const paper = form.querySelector('input[name="paperSize"]:checked');
    const issue = form.querySelector('input[name="issueType"]:checked');
    setError(paperGroup, paper ? '' : 'Choose a paper size.');
    setError(issueGroup, issue ? '' : 'Choose the issue you noticed.');
    if (!paper && !firstInvalid) firstInvalid = paperGroup;
    if (!issue && !firstInvalid) firstInvalid = issueGroup;

    const desc = description.value.trim();
    const descError = desc.length < 12 ? 'Please describe the issue in at least 12 characters.' : '';
    setError(description, descError);
    if (descError && !firstInvalid) firstInvalid = description;

    const pageVal = Number(pageInput.value);
    const pageError = (!Number.isInteger(pageVal) || pageVal < 1 || pageVal > 50) ? 'Enter a page number between 1 and 50.' : '';
    setError(pageInput, pageError);
    if (pageError && !firstInvalid) firstInvalid = pageInput;

    const email = emailInput.value.trim();
    const emailError = email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address.' : '';
    setError(emailInput, emailError);
    if (emailError && !firstInvalid) firstInvalid = emailInput;

    if (firstInvalid) {
      firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
      firstInvalid.focus?.({ preventScroll: true });
      return null;
    }
    return {
      paperSize: paper.value,
      issueType: issue.value,
      severity: form.elements.severity.value,
      page: pageVal,
      description: desc,
      reporterName: form.elements.reporterName.value.trim(),
      reporterEmail: email
    };
  };

  let submitting = false;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) return; // repeated clicks during flight must not create duplicates
    if (formError) formError.textContent = '';
    const payload = validate();
    if (!payload) return;

    submitting = true;
    submitBtn.classList.add('is-busy');
    submitBtn.disabled = true;
    submitBtn.setAttribute('aria-busy', 'true');
    submitBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> Saving…';

    try {
      const result = await submitPrintIssue(payload);
      if (referenceId) referenceId.textContent = `#${result.id}`;
      if (demoNotice) demoNotice.hidden = true;
      formPanel.hidden = true;
      successPanel.hidden = false;
      successPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast('Print layout issue saved.', 'success');
    } catch (error) {
      if (formError) formError.textContent = error.message || 'Something went wrong. Please try again.';
      toast(error.message || 'Could not save the report.', 'error');
    } finally {
      submitting = false;
      submitBtn.classList.remove('is-busy');
      submitBtn.disabled = false;
      submitBtn.removeAttribute('aria-busy');
      submitBtn.innerHTML = 'Log a print layout issue <span class="btn__arrow" aria-hidden="true">→</span>';
    }
  });

  $('#resetForm')?.addEventListener('click', () => {
    form.reset();
    preselect('paperSize', '', 'A4');
    preselect('issueType', '', 'cutoff');
    paintSummary();
    successPanel.hidden = true;
    formPanel.hidden = false;
    formPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  paintSummary();
}
