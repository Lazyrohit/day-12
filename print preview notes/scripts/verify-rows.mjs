/** Print the most recent saved rows from the Neon database in .env. */
import fs from 'node:fs';
const url = fs.readFileSync('.env', 'utf8').match(/^\s*DATABASE_URL\s*=\s*(.+?)\s*$/m)[1];
const { neon } = await import('@neondatabase/serverless');
const sql = neon(url);
const rows = await sql`SELECT id, paper_size AS "paperSize", issue_type AS "issueType", created_at AS "createdAt" FROM print_preview_notes ORDER BY id DESC LIMIT 10`;
console.log('Saved rows:', JSON.stringify(rows));
