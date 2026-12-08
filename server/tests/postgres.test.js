// Behaviour specific to the Postgres (Supabase) data layer.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { startDb, stopDb, login } from './helpers.js';
import { clearDatabase, seedRoutingRules, seedUsers, seedDatabase, TABLES } from '../src/seed/seedData.js';
import { query } from '../src/db/index.js';

let request;
before(async () => {
  request = supertest(await startDb());
});
after(stopDb);
beforeEach(async () => {
  await clearDatabase();
  await seedRoutingRules();
  await seedUsers();
});

test('full demo seed produces the same city as the MongoDB version', async () => {
  // Expected counts: PROGRESS.md 2026-11-12 entry (same deterministic PRNG seed on MongoDB).
  const counts = await seedDatabase();
  assert.deepEqual(counts, { users: 19, services: 20, ratings: 63, complaints: 60, routingRules: 14 });
  const [{ n }] = await query("select count(*)::int as n from complaints where code !~ '^PP-[0-9]{4}-[0-9]{4}$'");
  assert.equal(n, 0, 'every complaint has a PP-YYYY-NNNN code');
  const [{ notes }] = await query('select count(*)::int as notes from notifications');
  assert.equal(notes, 0, 'demo starts with an empty inbox');
});

test('malformed ids give 404, not a 500', async () => {
  const admin = await login(request, 'admin@pulse.dev');
  const auth = { Authorization: `Bearer ${admin}` };
  assert.equal((await request.get('/api/complaints/not-a-uuid').set(auth)).status, 404);
  assert.equal((await request.get('/api/services/123')).status, 404);
  assert.equal((await request.patch('/api/routing-rules/xyz').set(auth).send({ department: 'X' })).status, 404);
  assert.equal((await request.patch('/api/users/xyz').set(auth).send({ name: 'X' })).status, 404);
});

test('row level security is on for every table (Supabase public API sees nothing)', async () => {
  const rows = await query('select relname, relrowsecurity from pg_class where relname = any($1::text[])', [TABLES]);
  assert.equal(rows.length, TABLES.length);
  for (const r of rows) assert.equal(r.relrowsecurity, true, `${r.relname} has RLS`);
});

test('officer is notified on assignment; read-all clears the badge; admin sees open load', async () => {
  const citizen = await login(request, 'citizen@pulse.dev');
  const officer = await login(request, 'roads.officer@pulse.dev');
  const admin = await login(request, 'admin@pulse.dev');
  const sub = await request
    .post('/api/complaints')
    .set('Authorization', `Bearer ${citizen}`)
    .field({ category: 'ROADS', subType: 'Pothole', title: 'Pothole', description: 'd', location: '{"ward":"Alambagh"}' });
  assert.equal(sub.status, 201);

  const inbox = await request.get('/api/notifications').set('Authorization', `Bearer ${officer}`);
  assert.equal(inbox.body.unread, 1);
  assert.match(inbox.body.items[0].message, /^New medium complaint PP-\d{4}-0001/);
  await request.patch('/api/notifications/read-all').set('Authorization', `Bearer ${officer}`);
  assert.equal((await request.get('/api/notifications').set('Authorization', `Bearer ${officer}`)).body.unread, 0);

  const users = await request.get('/api/users?role=authority').set('Authorization', `Bearer ${admin}`);
  const rakesh = users.body.items.find((u) => u.email === 'roads.officer@pulse.dev');
  assert.equal(rakesh.openLoad, 1);
  assert.equal(rakesh.passwordHash, undefined);
  assert.deepEqual(rakesh.jurisdiction, { state: 'Uttar Pradesh', district: 'Lucknow', ward: '' });
});

test('admin edits a routing rule and the next complaint follows it', async () => {
  const admin = await login(request, 'admin@pulse.dev');
  const citizen = await login(request, 'citizen@pulse.dev');
  const rules = (await request.get('/api/routing-rules').set('Authorization', `Bearer ${admin}`)).body.items;
  const garbage = rules.find((r) => r.category === 'GARBAGE');
  const upd = await request
    .patch(`/api/routing-rules/${garbage._id}`)
    .set('Authorization', `Bearer ${admin}`)
    .send({ primaryRole: 'Senior Officer', slaHours: { high: 12 } });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.rule.primaryRole, 'Senior Officer');
  assert.equal(upd.body.rule.slaHours.high, 12);
  assert.equal(upd.body.rule.slaHours.low, 168, 'unspecified SLA fields keep their value');

  const res = await request
    .post('/api/complaints')
    .set('Authorization', `Bearer ${citizen}`)
    .field({ category: 'GARBAGE', title: 'Bin', description: 'd', severity: 'high', location: '{"ward":"Chowk"}' });
  assert.equal(res.body.complaint.assignedTo.designation, 'Senior Officer');
  const hours = (new Date(res.body.complaint.slaDueAt) - new Date(res.body.complaint.createdAt)) / 3600000;
  assert.ok(Math.abs(hours - 12) < 0.1, `SLA ~12h, got ${hours}`);
});
