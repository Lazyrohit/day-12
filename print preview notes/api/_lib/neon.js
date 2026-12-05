/**
 * Shared server-only Neon connection helper.
 * The connection string is read from DATABASE_URL on the server; it is never
 * exposed to browser JavaScript.
 */
let sqlPromise = null;

export function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL);
}

export async function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not configured');
  if (!sqlPromise) {
    sqlPromise = import('@neondatabase/serverless')
      .then(({ neon }) => neon(url))
      .catch((error) => { sqlPromise = null; throw error; });
  }
  return sqlPromise;
}

/** Retry transient Neon connection/network failures (safe for SELECT and INSERT
 *  only when the whole operation is retried before a response is sent). */
export async function withDbRetry(operation, attempts = 3) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try { return await operation(); }
    catch (error) {
      lastError = error;
      const message = String(error?.message || '');
      if (!/fetch failed|ECONN|ETIMEDOUT|timeout|connect|network/i.test(message) || i === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 350 * (i + 1)));
    }
  }
  throw lastError;
}

export function serializeEntry(row) {
  return {
    id: String(row.id),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    paperSize: String(row.paperSize),
    issueType: String(row.issueType)
  };
}
