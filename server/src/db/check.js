// npm run db:check -> read-only: can we reach DATABASE_URL, and what is already in its public schema?
// Prints table names and row counts only; never prints the connection string.
import { openDb } from './index.js';
import { TABLES } from '../seed/seedData.js';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set. Copy .env.example to server/.env (or .env in the repo root) and fill it in.');
  process.exit(1);
}
let db;
try {
  db = await openDb(url);
  const [{ version }] = await db.query('select version()');
  console.log(`Connected: ${db.label}\n${version.split(',')[0]}`);
  const tables = await db.query(
    "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1",
  );
  if (!tables.length) console.log('public schema: empty');
  for (const { table_name: t } of tables) {
    const [{ n }] = await db.query(`select count(*)::int as n from "${t}"`);
    console.log(`  ${TABLES.includes(t) ? '*' : ' '} ${t}: ${n} rows`);
  }
  const clash = tables.map((t) => t.table_name).filter((t) => TABLES.includes(t));
  if (clash.length) console.log(`\n* = table name used by Public Pulse; \`npm run seed\` will empty it: ${clash.join(', ')}`);
} catch (err) {
  console.error(`Could not connect: ${err.message}`);
  process.exitCode = 1;
} finally {
  await db?.close();
}
