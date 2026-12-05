/** Lightweight integrity check: JS syntax, local links, required page assets. */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = ['index.html', 'paper-sizes.html', 'print-issues.html', 'preview-lab.html', 'log-issue.html', 'dashboard.html'];
const errors = [];
const notes = [];

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.vercel', '.git'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(ROOT);
const scripts = files.filter((f) => /\.(m?js)$/.test(f));
for (const file of scripts) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (error) {
    errors.push(`Syntax error in ${path.relative(ROOT, file)}: ${error.stderr?.toString().split('\n')[0]}`);
  }
}
notes.push(`Checked ${scripts.length} JavaScript files.`);

const requiredAssets = ['assets/logo.svg', 'assets/favicon.svg', 'assets/sample-figure.svg', 'assets/paper-texture.svg'];
for (const asset of requiredAssets) {
  if (!fs.existsSync(path.join(ROOT, asset))) errors.push(`Missing asset: ${asset}`);
}

for (const page of PAGES) {
  const file = path.join(ROOT, page);
  if (!fs.existsSync(file)) { errors.push(`Missing page: ${page}`); continue; }
  const html = fs.readFileSync(file, 'utf8');

  if (!html.includes('rel="icon"') || !html.includes('/assets/favicon.svg')) errors.push(`${page}: favicon link missing`);
  if (!html.includes('/assets/logo.svg')) errors.push(`${page}: logo missing`);
  if (!html.includes('id="site-nav"')) errors.push(`${page}: navigation missing`);
  if (!html.includes('class="site-footer"')) errors.push(`${page}: footer missing`);
  if (!/<title>.+<\/title>/.test(html)) errors.push(`${page}: title missing`);
  if (!/name="description"/.test(html)) errors.push(`${page}: meta description missing`);
  if (!/name="theme-color"/.test(html)) errors.push(`${page}: theme color missing`);
  if (!html.includes('type="module"')) errors.push(`${page}: module script missing`);

  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    if (!ref || ref.startsWith('#') || ref.startsWith('http') || ref.startsWith('mailto:') || ref.startsWith('data:')) continue;
    if (ref.startsWith('/api/')) continue;
    const clean = ref.split(/[?#]/)[0].replace(/^\//, '');
    if (!clean) continue;
    if (!fs.existsSync(path.join(ROOT, clean))) errors.push(`${page}: broken local reference "${ref}"`);
  }
}
notes.push(`Checked ${PAGES.length} HTML pages.`);

console.log(notes.join('\n'));
if (errors.length) {
  console.error('\nProblems found:');
  errors.forEach((e) => console.error('  - ' + e));
  process.exitCode = 1;
} else {
  console.log('\nAll checks passed.');
}
