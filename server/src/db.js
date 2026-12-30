import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { hashPassword } from './auth.js';
import { SEED_DOCUMENTS, SEED_PASSWORD, SEED_USERS } from './seed-data.js';

/**
 * Thin adapter so the rest of the app only depends on `query(sql, params) -> rows`.
 * - DATABASE_URL set  -> real Postgres (used in production on Render)
 * - otherwise         -> PGlite (Postgres compiled to WASM), persisted to `dataDir`,
 *                        or in-memory when dataDir is omitted (used by tests)
 */
export async function createDb({ url, dataDir, ssl } = {}) {
  if (url) {
    const pool = new pg.Pool({
      connectionString: url,
      ssl: ssl ? { rejectUnauthorized: false } : undefined,
    });
    return {
      kind: 'postgres',
      query: async (text, params) => (await pool.query(text, params)).rows,
      exec: (sql) => pool.query(sql),
      close: () => pool.end(),
    };
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const lite = dataDir ? new PGlite(dataDir) : new PGlite();
  await lite.waitReady;
  return {
    kind: dataDir ? `pglite:${dataDir}` : 'pglite:memory',
    query: async (text, params) => (await lite.query(text, params)).rows,
    exec: (sql) => lite.exec(sql),
    close: () => lite.close(),
  };
}

export async function migrate(db) {
  const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await db.exec(schema);
}

export async function seed(db) {
  const existing = await db.query('SELECT COUNT(*)::int AS n FROM users');
  if (existing[0].n > 0) return;

  const ids = {};
  for (const u of SEED_USERS) {
    const [row] = await db.query(
      'INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id',
      [u.email, u.name, hashPassword(SEED_PASSWORD)],
    );
    ids[u.email] = row.id;
  }

  for (const d of SEED_DOCUMENTS) {
    const [doc] = await db.query(
      `INSERT INTO documents (owner_id, title, content, updated_by, created_at, updated_at)
       VALUES ($1, $2, $3, $1, now() - make_interval(days => $4::int), now() - make_interval(days => $5::int))
       RETURNING id`,
      [ids[d.owner], d.title, d.content, d.createdDaysAgo, d.updatedDaysAgo],
    );
    for (const s of d.shares) {
      await db.query(
        'INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)',
        [doc.id, ids[s.user], s.role],
      );
    }
  }
}
