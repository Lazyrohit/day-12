/** Shared server-side validation for print layout issue reports. */

export const PAPER_SIZES = ['A4', 'Letter'];
export const ISSUE_TYPES = ['Cut-off text', 'Blank page', 'Awkward break'];

const PAPER_ALIASES = { a4: 'A4', letter: 'Letter' };
const ISSUE_ALIASES = {
  cutoff: 'Cut-off text',
  'cut-off': 'Cut-off text',
  'cut-off text': 'Cut-off text',
  blank: 'Blank page',
  'blank page': 'Blank page',
  awkward: 'Awkward break',
  'awkward break': 'Awkward break'
};

export class ValidationError extends Error {}

function firstString(value) {
  if (typeof value === 'string') return value.trim();
  if (value == null) return '';
  return String(value).trim();
}

/**
 * Validate and normalise a submitted report.
 * Unknown values (including A3) and missing fields are rejected.
 * @returns {{paperSize: string, issueType: string}}
 */
export function normalizePrintIssue(body = {}) {
  const rawPaper = firstString(body.paperSize ?? body.paper_size);
  const rawIssue = firstString(body.issueType ?? body.issue_type);

  if (!rawPaper) throw new ValidationError('Paper size is required.');
  if (!rawIssue) throw new ValidationError('Issue type is required.');

  const paperKey = rawPaper.toLowerCase();
  const issueKey = rawIssue.toLowerCase();
  const paperSize = PAPER_ALIASES[paperKey];
  const issueType = ISSUE_ALIASES[issueKey];

  if (!paperSize || !PAPER_SIZES.includes(paperSize)) {
    throw new ValidationError('Unsupported paper size. Use A4 or Letter.');
  }
  if (!issueType || !ISSUE_TYPES.includes(issueType)) {
    throw new ValidationError('Unsupported issue type.');
  }
  return { paperSize, issueType };
}
