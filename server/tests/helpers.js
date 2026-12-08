// Offline test harness: in-process Postgres (PGlite) + the real Express app.
import os from 'node:os';
import path from 'node:path';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), 'public-pulse-test-uploads');

const { connectDB, closeDB } = await import('../src/db/index.js');
const { createApp } = await import('../src/app.js');

export async function startDb() {
  await connectDB('memory');
  return createApp();
}
export async function stopDb() {
  await closeDB();
}

export async function login(request, email, password = 'Pulse@123') {
  const res = await request.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.token;
}
