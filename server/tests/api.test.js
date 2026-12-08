import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import supertest from 'supertest';
import { startDb, stopDb, login } from './helpers.js';
import { clearDatabase, seedRoutingRules, seedUsers } from '../src/seed/seedData.js';
import { createService } from '../src/models/services.js';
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

test('register always creates a citizen; duplicate email is refused', async () => {
  const res = await request.post('/api/auth/register').send({ name: 'X', email: 'x@y.z', password: 'secret1', role: 'admin' });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'citizen');
  assert.equal(res.body.user.passwordHash, undefined);
  const dup = await request.post('/api/auth/register').send({ name: 'X', email: 'x@y.z', password: 'secret1' });
  assert.equal(dup.status, 409);
});

test('role guards: citizen cannot manage users or routing; admin can', async () => {
  const citizen = await login(request, 'citizen@pulse.dev');
  const admin = await login(request, 'admin@pulse.dev');
  assert.equal((await request.get('/api/users').set('Authorization', `Bearer ${citizen}`)).status, 403);
  assert.equal((await request.get('/api/routing-rules')).status, 401);
  const rules = await request.get('/api/routing-rules').set('Authorization', `Bearer ${admin}`);
  assert.equal(rules.status, 200);
  assert.equal(rules.body.items.length, 14);
});

test('route preview shows where a complaint would go', async () => {
  const admin = await login(request, 'admin@pulse.dev');
  const res = await request
    .post('/api/routing-rules/preview')
    .set('Authorization', `Bearer ${admin}`)
    .send({ category: 'GARBAGE', severity: 'high', location: { ward: 'Chowk' } });
  assert.equal(res.body.rule.department, 'Sanitation');
  assert.equal(res.body.officer.designation, 'Municipal Officer');
  assert.equal(res.body.escalationOfficer.designation, 'Senior Officer');
  assert.equal(res.body.slaHours, 48);
});

test('missing fields and bad severity give clear 400s', async () => {
  const citizen = await login(request, 'citizen@pulse.dev');
  const r1 = await request.post('/api/complaints').set('Authorization', `Bearer ${citizen}`).field({ category: 'ROADS' });
  assert.equal(r1.status, 400);
  assert.match(r1.body.message, /title, description/);
  const r2 = await request
    .post('/api/complaints')
    .set('Authorization', `Bearer ${citizen}`)
    .field({ category: 'ROADS', title: 't', description: 'd', severity: 'urgent', location: '{"ward":"Chowk"}' });
  assert.equal(r2.status, 400);
});

test('ratings: one per citizen per service, average recomputed', async () => {
  const s = await createService({ name: 'Civil Hospital', category: 'HOSPITALS' });
  const a = await login(request, 'citizen@pulse.dev');
  const b = await login(request, 'fatima@pulse.dev');
  await request.post('/api/ratings').set('Authorization', `Bearer ${a}`).send({ service: s._id, score: 2, review: 'meh' });
  await request.post('/api/ratings').set('Authorization', `Bearer ${a}`).send({ service: s._id, score: 4 });
  const res = await request.post('/api/ratings').set('Authorization', `Bearer ${b}`).send({ service: s._id, score: 5 });
  assert.equal(res.body.service.ratingCount, 2);
  assert.equal(res.body.service.avgRating, 4.5);
  const bad = await request.post('/api/ratings').set('Authorization', `Bearer ${b}`).send({ service: s._id, score: 9 });
  assert.equal(bad.status, 400);
});

test('analytics overview counts open/resolved, resolution time and hotspots', async () => {
  const citizen = await login(request, 'citizen@pulse.dev');
  const officer = await login(request, 'roads.officer@pulse.dev');
  const make = (ward) =>
    request
      .post('/api/complaints')
      .set('Authorization', `Bearer ${citizen}`)
      .field({ category: 'ROADS', subType: 'Pothole', title: 'p', description: 'd', location: JSON.stringify({ ward, lat: 26.8, lng: 80.9 }) });
  const c1 = (await make('Alambagh')).body.complaint;
  await make('Alambagh');
  await make('Chowk');
  await request.patch(`/api/complaints/${c1._id}/status`).set('Authorization', `Bearer ${officer}`).send({ status: 'IN_PROGRESS' });
  await request.patch(`/api/complaints/${c1._id}/status`).set('Authorization', `Bearer ${officer}`).send({ status: 'RESOLVED' });
  // Make the resolution take exactly 10 hours.
  const resolvedAt = new Date();
  await query('update complaints set created_at = $2, resolved_at = $3 where id = $1', [c1._id, new Date(resolvedAt - 10 * 3600 * 1000), resolvedAt]);

  const res = await request.get('/api/analytics/overview');
  assert.equal(res.status, 200);
  const s = res.body.summary;
  assert.equal(s.total, 3);
  assert.equal(s.open, 2);
  assert.equal(s.resolved, 1);
  assert.equal(s.avgResolutionHours, 10);
  assert.equal(res.body.hotspots[0].ward, 'Alambagh');
  assert.equal(res.body.hotspots[0].total, 2);
  assert.equal(res.body.byCategory.find((r) => r.category === 'ROADS').total, 3);
  assert.equal(res.body.byCategory.length, 10);
});
