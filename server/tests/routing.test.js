import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { startDb, stopDb, login } from './helpers.js';
import supertest from 'supertest';
import { clearDatabase, seedRoutingRules, seedUsers } from '../src/seed/seedData.js';
import { scoreRule } from '../src/services/routingEngine.js';
import { runEscalation } from '../src/services/escalationJob.js';
import { getComplaintPopulated } from '../src/models/complaints.js';
import { updatesFor, countNotificationsFor } from '../src/models/activity.js';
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

const pothole = (ward = 'Alambagh', severity = 'medium') => ({
  category: 'ROADS',
  subType: 'Pothole',
  title: 'Deep pothole',
  description: 'Pothole near the crossing',
  severity,
  location: JSON.stringify({ ward, lat: 26.81, lng: 80.9 }),
});

test('scoreRule prefers specific sub-type and ward, rejects mismatches', () => {
  const input = { category: 'ROADS', subType: 'Pothole', location: { ward: 'Chowk', district: 'Lucknow' } };
  assert.equal(scoreRule({ active: true, category: 'GARBAGE', jurisdiction: {} }, input), -1);
  assert.equal(scoreRule({ active: true, category: 'ROADS', subType: 'Drainage', jurisdiction: {} }, input), -1);
  assert.equal(scoreRule({ active: true, category: 'ROADS', subType: '', jurisdiction: {} }, input), 0);
  assert.equal(scoreRule({ active: true, category: 'ROADS', subType: 'Pothole', jurisdiction: { district: 'Lucknow' } }, input), 10);
  assert.equal(scoreRule({ active: true, category: 'ROADS', subType: '', jurisdiction: { ward: 'Aliganj' } }, input), -1);
});

test('pothole is routed Roads -> Roads Officer, timeline has Submitted/In review/Assigned', async () => {
  const token = await login(request, 'citizen@pulse.dev');
  const res = await request.post('/api/complaints').set('Authorization', `Bearer ${token}`).field(pothole());
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const c = res.body.complaint;
  assert.match(c.code, /^PP-\d{4}-0001$/);
  assert.equal(c.department, 'Roads');
  assert.equal(c.status, 'ASSIGNED');
  assert.equal(c.assignedTo.email, 'roads.officer@pulse.dev');
  assert.equal(c.escalationRole, 'SDM / DM');
  const statuses = (await updatesFor(c._id)).map((u) => u.status);
  assert.deepEqual(statuses.slice(0, 2), ['SUBMITTED', 'IN_REVIEW']);
  assert.ok(statuses.includes('ASSIGNED'));
});

test('ward-specific officer wins inside their ward (location factor)', async () => {
  const token = await login(request, 'citizen@pulse.dev');
  const res = await request.post('/api/complaints').set('Authorization', `Bearer ${token}`).field(pothole('Gomti Nagar'));
  assert.equal(res.body.complaint.assignedTo.email, 'roads.gomti@pulse.dev');
});

test('mid-day meal goes to MDM Officer; hospital medicines to Health Officer', async () => {
  const token = await login(request, 'citizen@pulse.dev');
  const mdm = await request
    .post('/api/complaints')
    .set('Authorization', `Bearer ${token}`)
    .field({ ...pothole(), category: 'SCHOOLS', subType: 'Mid-day meal' });
  assert.equal(mdm.body.complaint.assignedTo.designation, 'MDM Officer');
  assert.equal(mdm.body.complaint.escalationRole, 'District Authority');
  const med = await request
    .post('/api/complaints')
    .set('Authorization', `Bearer ${token}`)
    .field({ ...pothole(), category: 'HOSPITALS', subType: 'Medicines' });
  assert.equal(med.body.complaint.assignedTo.designation, 'Health Officer');
  assert.equal(med.body.complaint.escalationRole, 'District Health Authority');
});

test('critical severity escalates to SDM / DM immediately', async () => {
  const token = await login(request, 'citizen@pulse.dev');
  const res = await request.post('/api/complaints').set('Authorization', `Bearer ${token}`).field(pothole('Alambagh', 'critical'));
  assert.equal(res.body.complaint.escalationLevel, 1);
  assert.equal(res.body.complaint.escalatedTo.email, 'sdm@pulse.dev');
});

test('SLA breach escalates on the job run and notifies the escalation authority', async () => {
  const token = await login(request, 'citizen@pulse.dev');
  const res = await request.post('/api/complaints').set('Authorization', `Bearer ${token}`).field(pothole());
  await query('update complaints set sla_due_at = $2 where id = $1', [res.body.complaint._id, new Date(Date.now() - 1000)]);
  const codes = await runEscalation();
  assert.deepEqual(codes, [res.body.complaint.code]);
  const c = await getComplaintPopulated(res.body.complaint._id);
  assert.equal(c.escalationLevel, 1);
  assert.equal(c.escalatedTo.designation, 'SDM / DM');
  assert.ok(c.slaDueAt > new Date(), 'new SLA window set so it does not re-fire immediately');
  assert.equal(await countNotificationsFor(c.escalatedTo._id), 1);
  assert.deepEqual(await runEscalation(), []);
});

test('officer moves lifecycle forward; invalid jumps and other officers are refused', async () => {
  const citizen = await login(request, 'citizen@pulse.dev');
  const officer = await login(request, 'roads.officer@pulse.dev');
  const other = await login(request, 'health.officer@pulse.dev');
  const { body } = await request.post('/api/complaints').set('Authorization', `Bearer ${citizen}`).field(pothole());
  const id = body.complaint._id;

  const jump = await request.patch(`/api/complaints/${id}/status`).set('Authorization', `Bearer ${officer}`).send({ status: 'RESOLVED' });
  assert.equal(jump.status, 400);
  const foreign = await request.patch(`/api/complaints/${id}/status`).set('Authorization', `Bearer ${other}`).send({ status: 'IN_PROGRESS' });
  assert.equal(foreign.status, 403);

  const p = await request.patch(`/api/complaints/${id}/status`).set('Authorization', `Bearer ${officer}`).send({ status: 'IN_PROGRESS', note: 'Team sent' });
  assert.equal(p.body.complaint.status, 'IN_PROGRESS');
  const r = await request.patch(`/api/complaints/${id}/status`).set('Authorization', `Bearer ${officer}`).send({ status: 'RESOLVED', note: 'Filled' });
  assert.equal(r.body.complaint.status, 'RESOLVED');
  assert.ok(r.body.complaint.resolvedAt);

  const fb = await request.post(`/api/complaints/${id}/feedback`).set('Authorization', `Bearer ${citizen}`).send({ score: 4, comment: 'Quick' });
  assert.equal(fb.body.complaint.citizenFeedback.score, 4);

  const detail = await request.get(`/api/complaints/${id}`).set('Authorization', `Bearer ${citizen}`);
  assert.deepEqual(
    detail.body.updates.filter((u) => u.type === 'status').map((u) => u.status).filter((s, i, a) => a.indexOf(s) === i),
    ['SUBMITTED', 'IN_REVIEW', 'IN_PROGRESS', 'RESOLVED'],
  );
});
