// One tiny query interface over two drivers:
//   - DATABASE_URL (Supabase Postgres)  -> node-postgres Pool
//   - no URL / 'memory'                 -> PGlite (real Postgres compiled to WASM, in-process)
// Tests and the offline demo use PGlite, so the gate never needs the network.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCHEMA = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../db/schema.sql'), 'utf8');

let current = null;

/** Open a database. Does not change the active one; see connectDB / useDb. */
export async function openDb(url) {
  if (!url || url === 'memory') {
    const { PGlite } = await import('@electric-sql/pglite');
    const pg = new PGlite();
    await pg.waitReady;
    return {
      kind: 'pglite',
      label: 'in-memory Postgres (PGlite)',
      query: async (text, params = []) => (await pg.query(text, params)).rows,
      exec: (sql) => pg.exec(sql),
      close: () => pg.close(),
    };
  }
  const { default: pgLib } = await import('pg');
  const host = safeHost(url);
  const local = /^(localhost|127\.0\.0\.1|::1)$/.test(host);
  const pool = new pgLib.Pool({
    connectionString: url,
    max: 5,
    // Supabase requires TLS; its pooler certificate is not in Node's default CA store.
    ssl: local ? false : { rejectUnauthorized: false },
  });
  await pool.query('select 1');
  return {
    kind: 'postgres',
    label: `Postgres at ${host}`,
    query: async (text, params = []) => (await pool.query(text, params)).rows,
    exec: (sql) => pool.query(sql),
    close: () => pool.end(),
  };
}

/** Hostname of DATABASE_URL, or an error that says what is wrong without echoing the secret. */
function safeHost(url) {
  const hints = [];
  if (/\[YOUR-PASSWORD\]|\[REGION\]|\[[A-Z-]+\]/.test(url)) hints.push('it still contains a [PLACEHOLDER] from the template');
  if (!/^postgres(ql)?:\/\//.test(url)) hints.push('it must start with postgresql://');
  if ((url.match(/@/g) || []).length > 1) {
    hints.push('the password seems to contain "@": URL-encode special characters (@ -> %40, # -> %23, / -> %2F) or reset the password to letters and digits');
  }
  if (/\s/.test(url)) hints.push('it contains spaces or quotes around it; paste the bare URI');
  try {
    return new URL(url).hostname;
  } catch {
    throw new Error(
      `DATABASE_URL is not a valid postgres:// URL${hints.length ? `: ${hints.join('; ')}` : ''}. Copy it from Supabase > Connect > Session pooler.`,
    );
  }
}

export function useDb(db) {
  current = db;
}

export function isConnected() {
  return current !== null;
}

export function dbKind() {
  return current?.kind || 'none';
}

export function dbLabel() {
  return current?.label || 'none';
}

/** Run a query on the active database; returns rows. */
export function query(text, params) {
  if (!current) throw new Error('Database not connected.');
  return current.query(text, params);
}

export async function one(text, params) {
  return (await query(text, params))[0] || null;
}

export async function migrate(db = current) {
  await db.exec(SCHEMA);
  await db.exec(`
    alter table users add column if not exists email_verified boolean not null default false;
    alter table users add column if not exists verification_code text;
    alter table users add column if not exists verification_expires_at timestamptz;
  `);
}

/** Open, migrate and activate. */
export async function connectDB(url = process.env.DATABASE_URL) {
  if (!url) {
    throw new Error('DATABASE_URL is not set. Copy .env.example to server/.env and paste your Supabase connection string.');
  }
  const db = await openDb(url);
  await migrate(db);
  useDb(db);
  console.log(`Database connected: ${db.label}`);
  return db;
}

export async function closeDB() {
  const db = current;
  current = null;
  await db?.close();
}
