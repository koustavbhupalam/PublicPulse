// Demo data. Deterministic (fixed PRNG seed) so every run produces the same city.
import { query } from '../db/index.js';
import { createUser, countUsers } from '../models/users.js';
import { createService, recomputeRating, countServices } from '../models/services.js';
import { upsertRating, countRatings } from '../models/ratings.js';
import { createRule, countRules } from '../models/routingRules.js';
import { insertComplaint, saveComplaint, countComplaints } from '../models/complaints.js';
import { addUpdate, updatesFor } from '../models/activity.js';
import { routeComplaint, escalateComplaint } from '../services/routingEngine.js';
import { WARDS, DEFAULT_DISTRICT, DEFAULT_STATE } from '../cityData.js';

export const DEMO_PASSWORD = 'Pulse@123';
const LKO = { state: DEFAULT_STATE, district: DEFAULT_DISTRICT };

// Slide 7 routing table + the remaining service categories.
export const ROUTING_RULES = [
  { category: 'ROADS', subType: 'Pothole', department: 'Roads', primaryRole: 'Roads Officer', escalationRole: 'SDM / DM' },
  { category: 'ROADS', subType: '', department: 'Roads', primaryRole: 'Roads Officer', escalationRole: 'SDM / DM' },
  { category: 'GARBAGE', subType: '', department: 'Sanitation', primaryRole: 'Municipal Officer', escalationRole: 'Senior Officer' },
  { category: 'SCHOOLS', subType: 'School toilet', department: 'Education', primaryRole: 'Education Officer', escalationRole: 'SDM / DM' },
  { category: 'SCHOOLS', subType: 'Mid-day meal', department: 'Education', primaryRole: 'MDM Officer', escalationRole: 'District Authority' },
  { category: 'SCHOOLS', subType: '', department: 'Education', primaryRole: 'Education Officer', escalationRole: 'SDM / DM' },
  { category: 'HOSPITALS', subType: 'Medicines', department: 'Health', primaryRole: 'Health Officer', escalationRole: 'District Health Authority' },
  { category: 'HOSPITALS', subType: '', department: 'Health', primaryRole: 'Health Officer', escalationRole: 'District Health Authority' },
  { category: 'STREETLIGHTS', subType: '', department: 'Electrical', primaryRole: 'Local Authority', escalationRole: 'Senior Officer' },
  { category: 'WATER', subType: '', department: 'Water Works', primaryRole: 'Water Works Officer', escalationRole: 'Senior Officer' },
  { category: 'TOILETS', subType: '', department: 'Sanitation', primaryRole: 'Municipal Officer', escalationRole: 'Senior Officer' },
  { category: 'PARKS', subType: '', department: 'Horticulture', primaryRole: 'Parks Officer', escalationRole: 'Senior Officer' },
  { category: 'TRANSPORT', subType: '', department: 'Transport', primaryRole: 'Transport Officer', escalationRole: 'District Authority' },
  { category: 'OTHER', subType: '', department: 'General Administration', primaryRole: 'Municipal Officer', escalationRole: 'Senior Officer' },
];

const OFFICERS = [
  ['Rakesh Verma', 'roads.officer@pulse.dev', 'Roads Officer', 'Roads', ''],
  ['Neha Srivastava', 'roads.gomti@pulse.dev', 'Roads Officer', 'Roads', 'Gomti Nagar'],
  ['Anil Kumar (SDM)', 'sdm@pulse.dev', 'SDM / DM', 'Administration', ''],
  ['Sunita Yadav', 'municipal.officer@pulse.dev', 'Municipal Officer', 'Sanitation', ''],
  ['Vikram Singh', 'senior.officer@pulse.dev', 'Senior Officer', 'Municipal Corporation', ''],
  ['Priya Mishra', 'education.officer@pulse.dev', 'Education Officer', 'Education', ''],
  ['Mohd. Arif', 'mdm.officer@pulse.dev', 'MDM Officer', 'Education', ''],
  ['Kavita Pandey', 'district.authority@pulse.dev', 'District Authority', 'District Administration', ''],
  ['Dr. Sanjay Gupta', 'health.officer@pulse.dev', 'Health Officer', 'Health', ''],
  ['Dr. Rekha Tiwari', 'dha@pulse.dev', 'District Health Authority', 'Health', ''],
  ['Amit Chauhan', 'electrical@pulse.dev', 'Local Authority', 'Electrical', ''],
  ['Rohit Saxena', 'water.officer@pulse.dev', 'Water Works Officer', 'Water Works', ''],
  ['Pooja Dixit', 'parks.officer@pulse.dev', 'Parks Officer', 'Horticulture', ''],
  ['Imran Khan', 'transport.officer@pulse.dev', 'Transport Officer', 'Transport', ''],
];

const CITIZENS = [
  ['Aarav Sharma', 'citizen@pulse.dev', 'Hazratganj'],
  ['Fatima Siddiqui', 'fatima@pulse.dev', 'Chowk'],
  ['Rahul Tripathi', 'rahul@pulse.dev', 'Alambagh'],
  ['Ananya Joshi', 'ananya@pulse.dev', 'Gomti Nagar'],
];

const SERVICES = [
  ['Government Inter College, Hazratganj', 'SCHOOLS', 'Hazratganj'],
  ['Primary School, Chowk', 'SCHOOLS', 'Chowk'],
  ['Kendriya Vidyalaya, Aliganj', 'SCHOOLS', 'Aliganj'],
  ['Civil Hospital', 'HOSPITALS', 'Hazratganj'],
  ['Community Health Centre, Alambagh', 'HOSPITALS', 'Alambagh'],
  ['Urban PHC, Indira Nagar', 'HOSPITALS', 'Indira Nagar'],
  ['Kanpur Road (Alambagh stretch)', 'ROADS', 'Alambagh'],
  ['Faizabad Road', 'ROADS', 'Indira Nagar'],
  ['Shaheed Path', 'ROADS', 'Gomti Nagar'],
  ['Street lighting, Aminabad market', 'STREETLIGHTS', 'Aminabad'],
  ['Ward garbage collection, Chowk', 'GARBAGE', 'Chowk'],
  ['Ward garbage collection, Rajajipuram', 'GARBAGE', 'Rajajipuram'],
  ['Jal Sansthan supply, Mahanagar', 'WATER', 'Mahanagar'],
  ['Jal Sansthan supply, Jankipuram', 'WATER', 'Jankipuram'],
  ['Public toilet, Charbagh', 'TOILETS', 'Alambagh'],
  ['Public toilet, Aminabad', 'TOILETS', 'Aminabad'],
  ['Janeshwar Mishra Park', 'PARKS', 'Gomti Nagar'],
  ['Begum Hazrat Mahal Park', 'PARKS', 'Hazratganj'],
  ['City bus stop, Polytechnic', 'TRANSPORT', 'Indira Nagar'],
  ['City bus stop, Charbagh', 'TRANSPORT', 'Alambagh'],
];

// [category, subType, title, description, weight-by-ward hint]
const TEMPLATES = [
  ['ROADS', 'Pothole', 'Deep pothole near the crossing', 'Large pothole causing two-wheeler accidents, especially at night.', 'Alambagh'],
  ['ROADS', 'Pothole', 'Multiple potholes after rain', 'Road surface broken in several places after the last rain.', 'Indira Nagar'],
  ['ROADS', 'Drainage', 'Drain overflowing onto road', 'Blocked drain overflows onto the road and water stays for days.', 'Chowk'],
  ['ROADS', 'Road condition', 'Road dug up and left unfinished', 'Road was dug for a pipeline and never repaired.', 'Gomti Nagar'],
  ['GARBAGE', 'Overflowing bin', 'Garbage bin overflowing for a week', 'The community bin has not been cleared; stray animals spread waste.', 'Chowk'],
  ['GARBAGE', 'Missed collection', 'Door-to-door collection missed', 'No garbage pickup in our lane for the last 4 days.', 'Rajajipuram'],
  ['SCHOOLS', 'School toilet', 'School toilets not cleaned', 'Girls toilet at the school is dirty and has no water.', 'Chowk'],
  ['SCHOOLS', 'Mid-day meal', 'Poor quality mid-day meal', 'Children report undercooked food in mid-day meal this week.', 'Hazratganj'],
  ['HOSPITALS', 'Medicines', 'Essential medicines out of stock', 'Pharmacy says basic medicines are unavailable for a week.', 'Alambagh'],
  ['HOSPITALS', 'Waiting time', 'Very long OPD waiting time', 'Waited more than 4 hours in OPD with only one doctor present.', 'Hazratganj'],
  ['STREETLIGHTS', 'Non-functional light', 'Streetlights not working', 'Five streetlights in a row are off; the lane is unsafe at night.', 'Aminabad'],
  ['STREETLIGHTS', 'Dark spot', 'Dark stretch near the park', 'No lighting on the stretch near the park gate.', 'Jankipuram'],
  ['WATER', 'No water', 'No water supply since morning', 'Taps are dry in the entire block since yesterday.', 'Mahanagar'],
  ['WATER', 'Leak', 'Pipeline leaking on main road', 'Clean water leaking continuously from a burst pipe.', 'Jankipuram'],
  ['TOILETS', 'Cleanliness', 'Public toilet unusable', 'Public toilet near the station is extremely dirty.', 'Alambagh'],
  ['PARKS', 'Maintenance', 'Broken swings in the park', 'Children play equipment is broken and unsafe.', 'Gomti Nagar'],
  ['TRANSPORT', 'Bus stop', 'Bus stop shelter damaged', 'The shelter roof is broken, no seating for passengers.', 'Indira Nagar'],
  ['OTHER', 'General', 'Stray cattle on main road', 'Stray cattle block traffic near the market every evening.', 'Aminabad'],
];

const REVIEWS = {
  5: ['Excellent, very well maintained.', 'Staff were helpful and quick.'],
  4: ['Good overall, small issues.', 'Clean and functional most days.'],
  3: ['Average. Needs more attention.', 'Okay, but inconsistent.'],
  2: ['Poor maintenance.', 'Frequently not working.'],
  1: ['Very bad, needs urgent action.', 'Unusable most of the time.'],
};

/** Small deterministic PRNG (mulberry32). */
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TABLES = [
  'users',
  'services',
  'routing_rules',
  'ratings',
  'complaints',
  'complaint_updates',
  'notifications',
  'counters',
];

export async function clearDatabase() {
  await query(`truncate ${TABLES.join(', ')} restart identity cascade`);
}

export async function seedRoutingRules() {
  const out = [];
  for (const r of ROUTING_RULES) out.push(await createRule({ ...r, jurisdiction: { ...LKO, ward: '' } }));
  return out;
}

const makeUser = (fields) => createUser({ ...fields, password: DEMO_PASSWORD });

export async function seedUsers() {
  const admin = await makeUser({ name: 'Admin (Nagar Nigam)', email: 'admin@pulse.dev', role: 'admin', jurisdiction: LKO });
  const officers = [];
  for (const [name, email, designation, department, ward] of OFFICERS) {
    officers.push(await makeUser({ name, email, role: 'authority', designation, department, jurisdiction: { ...LKO, ward } }));
  }
  const citizens = [];
  for (const [name, email, ward] of CITIZENS) {
    citizens.push(await makeUser({ name, email, role: 'citizen', jurisdiction: { ...LKO, ward } }));
  }
  return { admin, officers, citizens };
}

/** Full demo dataset on the active database. Returns a short summary. */
export async function seedDatabase({ complaints: complaintCount = 60 } = {}) {
  const rand = rng(20261113);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const wardOf = (name) => WARDS.find((w) => w.name === name) || WARDS[0];
  const jitter = () => (rand() - 0.5) * 0.012;

  await clearDatabase();
  await seedRoutingRules();
  const { citizens } = await seedUsers();

  const services = [];
  for (const [name, category, ward] of SERVICES) {
    const w = wardOf(ward);
    services.push(
      await createService({
        name,
        category,
        location: { ...LKO, ward, address: `${ward}, Lucknow`, lat: w.lat + jitter(), lng: w.lng + jitter() },
      }),
    );
  }

  // Ratings: each citizen rates most services; some services are clearly worse than others.
  for (const s of services) {
    const base = 1.5 + rand() * 3.5;
    for (const c of citizens) {
      if (rand() < 0.25) continue;
      const score = Math.max(1, Math.min(5, Math.round(base + (rand() - 0.5) * 2)));
      await upsertRating({ userId: c._id, serviceId: s._id, score, review: pick(REVIEWS[score]) });
    }
    await recomputeRating(s._id);
  }

  const HOUR = 3600 * 1000;
  const now = Date.now();
  for (let i = 0; i < complaintCount; i++) {
    const [category, subType, title, description, hotWard] = pick(TEMPLATES);
    const ward = rand() < 0.65 ? wardOf(hotWard) : pick(WARDS);
    const severity = rand() < 0.08 ? 'critical' : rand() < 0.3 ? 'high' : rand() < 0.75 ? 'medium' : 'low';
    const service = services.find((s) => s.category === category && s.location.ward === ward.name);
    const ageDays = Math.floor(rand() * 40);
    const createdAt = new Date(now - ageDays * 24 * HOUR - rand() * 10 * HOUR);

    const c = await insertComplaint({
      citizen: pick(citizens)._id,
      category,
      subType,
      title,
      description,
      severity,
      service: service?._id,
      location: { ...LKO, ward: ward.name, address: `Near ${ward.name} market, Lucknow`, lat: ward.lat + jitter(), lng: ward.lng + jitter() },
    });
    await routeComplaint(c);

    // Older complaints are more likely to be finished.
    const r = rand();
    let target = 'ASSIGNED';
    if (ageDays > 20) target = r < 0.75 ? 'RESOLVED' : r < 0.85 ? 'REJECTED' : 'IN_PROGRESS';
    else if (ageDays > 5) target = r < 0.5 ? 'RESOLVED' : r < 0.8 ? 'IN_PROGRESS' : 'ASSIGNED';
    else target = r < 0.15 ? 'RESOLVED' : r < 0.5 ? 'IN_PROGRESS' : 'ASSIGNED';

    const steps = [];
    if (['IN_PROGRESS', 'RESOLVED'].includes(target)) steps.push(['IN_PROGRESS', 'Team dispatched to inspect the site.']);
    if (target === 'RESOLVED') steps.push(['RESOLVED', 'Work completed and verified on site.']);
    if (target === 'REJECTED') steps.push(['REJECTED', 'Duplicate of an existing complaint at the same location.']);
    for (const [status, note] of steps) {
      c.status = status;
      await saveComplaint(c);
      await addUpdate({ complaint: c._id, status, note, by: c.assignedTo });
    }
    // Some overdue open items were escalated in the past.
    const open = !['RESOLVED', 'REJECTED'].includes(target);
    if (open && ageDays > 8 && c.escalationLevel === 0 && rand() < 0.5) {
      await escalateComplaint(c, 'SLA breached without resolution.');
    }

    // Backdate so the dashboards show a believable 40-day history.
    const resolutionHours = 6 + rand() * (severity === 'critical' ? 30 : severity === 'high' ? 60 : 140);
    const resolvedAt = target === 'RESOLVED' ? new Date(Math.min(now, createdAt.getTime() + resolutionHours * HOUR)) : null;
    const slaHours = { low: 168, medium: 72, high: 48, critical: 24 }[severity];
    const feedback = target === 'RESOLVED' && rand() < 0.6 ? 2 + Math.floor(rand() * 4) : null;
    await query(
      `update complaints set created_at = $2, updated_at = $3, resolved_at = $4, sla_due_at = $5,
         escalated_at = case when escalated_at is null then null else $6::timestamptz end,
         feedback_score = $7, feedback_comment = $8
       where id = $1`,
      [
        c._id,
        createdAt,
        resolvedAt || createdAt,
        resolvedAt,
        new Date(createdAt.getTime() + slaHours * HOUR * (c.escalationLevel + 1)),
        new Date(createdAt.getTime() + slaHours * HOUR),
        feedback,
        feedback ? 'Thanks for fixing it.' : '',
      ],
    );
    const updates = await updatesFor(c._id);
    const span = (resolvedAt ? resolvedAt.getTime() : Math.min(now, createdAt.getTime() + 48 * HOUR)) - createdAt.getTime();
    for (const [idx, u] of updates.entries()) {
      const at = new Date(createdAt.getTime() + (idx < 3 ? idx * 60000 : (span * idx) / updates.length));
      await query('update complaint_updates set created_at = $2, updated_at = $2 where id = $1', [u._id, at]);
    }
  }

  // Seed notifications were generated by the engine; clear them so the demo starts clean.
  await query('delete from notifications');
  return {
    users: await countUsers(),
    services: await countServices(),
    ratings: await countRatings(),
    complaints: await countComplaints(),
    routingRules: await countRules(),
  };
}
