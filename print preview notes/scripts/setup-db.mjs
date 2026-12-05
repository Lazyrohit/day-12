/**
 * Apply database/schema.sql to the Neon database configured in .env and verify it.
 * The connection string is read from .env and never printed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = fs.readFileSync(path.join(root, '.env'), 'utf8');
const match = env.match(/^\s*DATABASE_URL\s*=\s*(.+?)\s*$/m);
if (!match) throw new Error('DATABASE_URL is missing from .env');
process.env.DATABASE_URL = match[1];

const { neon } = await import('@neondatabase/serverless');
const sql = neon(process.env.DATABASE_URL);

const schema = fs.readFileSync(path.join(root, 'database', 'schema.sql'), 'utf8');
const statement = schema
  .split('\n')
  .filter((line) => !line.trimStart().startsWith('--'))
  .join('\n')
  .trim();
await sql.query(statement);

const columns = await sql`
  SELECT column_name, data_type, is_nullable
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'print_preview_notes'
  ORDER BY ordinal_position`;
const count = await sql`SELECT COUNT(*)::int AS total FROM print_preview_notes`;

console.log('Schema applied. Table: print_preview_notes');
console.log('Columns:', columns.map((c) => `${c.column_name} (${c.data_type})`).join(', '));
console.log('Existing rows:', count[0].total);
