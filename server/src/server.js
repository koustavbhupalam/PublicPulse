import path from 'node:path';
import fs from 'node:fs';
import { createApp } from './app.js';
import { connectDB } from './db/index.js';
import { startEscalationJob } from './services/escalationJob.js';

const PORT = Number(process.env.PORT) || 5000;

try {
  await connectDB();
} catch (err) {
  console.error(`\nCould not connect to the database: ${err.message}\n`);
  process.exit(1);
}

const dist = path.resolve('..', 'client', 'dist');
const app = createApp({ clientDist: fs.existsSync(dist) ? dist : undefined });

app.listen(PORT, () => console.log(`Public Pulse API on http://localhost:${PORT}`));
startEscalationJob();
