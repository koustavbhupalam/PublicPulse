// npm run seed  -> wipes DATABASE_URL (Supabase) and loads the demo city (Lucknow).
// The city is built in an in-process Postgres first (thousands of small queries, fast locally),
// then copied to the target in a few bulk inserts, so seeding a remote database takes seconds.
import { openDb, useDb, migrate, closeDB } from '../db/index.js';
import { seedDatabase, TABLES, DEMO_PASSWORD } from './seedData.js';

const BATCH = 200;

async function copyTable(from, to, table) {
  const rows = await from.query(`select * from ${table}`);
  if (!rows.length) return 0;
  const cols = Object.keys(rows[0]);
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    const params = [];
    const values = chunk.map((r) => `(${cols.map((c) => `$${params.push(r[c])}`).join(', ')})`);
    await to.query(`insert into ${table} (${cols.join(', ')}) values ${values.join(', ')}`, params);
  }
  return rows.length;
}

const url = process.env.DATABASE_URL;
let target;
try {
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to server/.env and paste your Supabase connection string.');
  console.log('Building the demo city locally...');
  const local = await openDb('memory');
  await migrate(local);
  useDb(local);
  const counts = await seedDatabase();

  target = await openDb(url);
  console.log(`Writing to ${target.label} (this clears existing Public Pulse data)...`);
  await migrate(target);
  await target.query(`truncate ${TABLES.join(', ')} restart identity cascade`);
  for (const t of TABLES) await copyTable(local, target, t);
  await closeDB();

  console.log('Done:', counts);
  console.log(`\nDemo logins (password: ${DEMO_PASSWORD})`);
  console.log('  citizen   citizen@pulse.dev');
  console.log('  officer   roads.officer@pulse.dev   (Roads Officer, Lucknow)');
  console.log('  officer   roads.gomti@pulse.dev     (Roads Officer, Gomti Nagar ward)');
  console.log('  escalate  sdm@pulse.dev             (SDM / DM)');
  console.log('  officer   health.officer@pulse.dev');
  console.log('  admin     admin@pulse.dev');
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await target?.close();
}
