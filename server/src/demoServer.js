// Offline fallback: `npm run demo` starts an in-process Postgres (PGlite), seeds the demo city and serves the API.
// Use it when Supabase is unreachable (e.g. venue Wi-Fi). Data resets on every restart.
import path from 'node:path';
import fs from 'node:fs';
import { connectDB, closeDB } from './db/index.js';
import { createApp } from './app.js';
import { seedDatabase } from './seed/seedData.js';
import { startEscalationJob } from './services/escalationJob.js';

process.env.JWT_SECRET ||= 'offline-demo-secret';
const PORT = Number(process.env.PORT) || 5000;

await connectDB('memory');
console.log('Seeding demo data...');
console.log('Seeded:', await seedDatabase());

const dist = path.resolve('..', 'client', 'dist');
const app = createApp({ clientDist: fs.existsSync(dist) ? dist : undefined });
app.listen(PORT, () => console.log(`Public Pulse (offline demo) on http://localhost:${PORT}`));
startEscalationJob();

const shutdown = async () => {
  await closeDB();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
