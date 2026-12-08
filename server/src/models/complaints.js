import { query, one } from '../db/index.js';
import { insertRow, isId, likeEscape } from './sql.js';
import { findUsersByIds, pickUser } from './users.js';
import { findServicesByIds } from './services.js';
import { OPEN_STATUSES } from '../constants.js';

/** Row -> plain complaint (references are ids). */
export function toComplaint(r) {
  if (!r) return null;
  return {
    _id: r.id,
    code: r.code,
    citizen: r.citizen_id,
    category: r.category,
    subType: r.sub_type,
    service: r.service_id,
    title: r.title,
    description: r.description,
    photos: r.photos || [],
    location: { address: r.address, ward: r.ward, district: r.district, state: r.state, lat: r.lat, lng: r.lng },
    severity: r.severity,
    status: r.status,
    department: r.department,
    primaryRole: r.primary_role,
    escalationRole: r.escalation_role,
    routingRule: r.routing_rule_id,
    assignedTo: r.assigned_to,
    escalationLevel: r.escalation_level,
    escalatedTo: r.escalated_to,
    escalatedAt: r.escalated_at,
    slaDueAt: r.sla_due_at,
    resolvedAt: r.resolved_at,
    citizenFeedback: r.feedback_score ? { score: r.feedback_score, comment: r.feedback_comment } : undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const id = (v) => (v && typeof v === 'object' ? v._id : v) ?? null;

async function nextCode() {
  const { seq } = await one(
    `insert into counters (name, seq) values ('complaint', 1)
     on conflict (name) do update set seq = counters.seq + 1 returning seq`,
  );
  return `PP-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
}

export async function insertComplaint(c) {
  const l = c.location || {};
  const r = await insertRow('complaints', {
    code: await nextCode(),
    citizen_id: id(c.citizen),
    category: c.category,
    sub_type: c.subType || '',
    service_id: isId(id(c.service)) ? id(c.service) : undefined,
    title: String(c.title).trim(),
    description: c.description,
    photos: c.photos || [],
    address: l.address || '',
    ward: l.ward || '',
    district: l.district || '',
    state: l.state || '',
    lat: l.lat ?? undefined,
    lng: l.lng ?? undefined,
    severity: c.severity || 'medium',
    status: c.status || 'SUBMITTED',
  });
  return toComplaint(r);
}

/** Persist the mutable workflow fields of a plain complaint object (the routing engine mutates and saves). */
export async function saveComplaint(c) {
  const r = await one(
    `update complaints set
       status = $2, department = $3, primary_role = $4, escalation_role = $5, routing_rule_id = $6,
       assigned_to = $7, escalation_level = $8, escalated_to = $9, escalated_at = $10, sla_due_at = $11,
       resolved_at = $12, feedback_score = $13, feedback_comment = $14, updated_at = now()
     where id = $1 returning *`,
    [
      c._id,
      c.status,
      c.department || '',
      c.primaryRole || '',
      c.escalationRole || '',
      id(c.routingRule),
      id(c.assignedTo),
      c.escalationLevel || 0,
      id(c.escalatedTo),
      c.escalatedAt || null,
      c.slaDueAt || null,
      c.resolvedAt || null,
      c.citizenFeedback?.score ?? null,
      c.citizenFeedback?.comment ?? '',
    ],
  );
  Object.assign(c, toComplaint(r));
  return c;
}

export async function getComplaint(complaintId) {
  if (!isId(complaintId)) return null;
  return toComplaint(await one('select * from complaints where id = $1', [complaintId]));
}

/** Replace reference ids with the small objects the API has always returned. */
export async function populate(list) {
  const userIds = list.flatMap((c) => [c.citizen, c.assignedTo, c.escalatedTo]).filter(Boolean);
  const [users, services] = await Promise.all([
    findUsersByIds(userIds),
    findServicesByIds(list.map((c) => c.service).filter(Boolean)),
  ]);
  return list.map((c) => {
    const s = services.get(c.service);
    return {
      ...c,
      citizen: pickUser(users.get(c.citizen), ['name', 'email', 'phone']) || c.citizen,
      assignedTo: pickUser(users.get(c.assignedTo), ['name', 'designation', 'department', 'email', 'phone']),
      escalatedTo: pickUser(users.get(c.escalatedTo), ['name', 'designation', 'department', 'email']),
      service: s ? { _id: s._id, name: s.name, category: s.category, location: s.location, avgRating: s.avgRating } : null,
    };
  });
}

export async function getComplaintPopulated(complaintId) {
  const c = await getComplaint(complaintId);
  return c ? (await populate([c]))[0] : null;
}

/**
 * Build a WHERE clause from the list filters.
 * scope: { citizen } | { officer } | {} (admin).
 */
export function complaintWhere({ citizen, officer, status, statusIn, category, severity, ward, q, overdue, escalated } = {}) {
  const where = [];
  const params = [];
  const p = (v) => `$${params.push(v)}`;
  if (citizen) where.push(`citizen_id = ${p(citizen)}`);
  if (officer) {
    const o = p(officer);
    where.push(`(assigned_to = ${o} or escalated_to = ${o})`);
  }
  if (statusIn) where.push(`status = any(${p(statusIn)}::text[])`);
  if (status) where.push(`status = ${p(status)}`);
  if (category) where.push(`category = ${p(category)}`);
  if (severity) where.push(`severity = ${p(severity)}`);
  if (ward) where.push(`ward = ${p(ward)}`);
  if (overdue) where.push(`status = any(${p(OPEN_STATUSES)}::text[]) and sla_due_at < now()`);
  if (escalated) where.push('escalation_level > 0');
  if (q) {
    const like = p(`%${likeEscape(q)}%`);
    where.push(`(title ilike ${like} or code ilike ${like} or description ilike ${like} or address ilike ${like})`);
  }
  return { sql: where.length ? `where ${where.join(' and ')}` : '', params };
}

export async function listComplaints(filters, { limit = 20, offset = 0 } = {}) {
  const { sql, params } = complaintWhere(filters);
  const [rows, [{ n }]] = await Promise.all([
    query(`select * from complaints ${sql} order by created_at desc limit ${Number(limit)} offset ${Number(offset)}`, params),
    query(`select count(*)::int as n from complaints ${sql}`, params),
  ]);
  return { items: await populate(rows.map(toComplaint)), total: n };
}

export async function overdueOpenComplaints(maxLevel) {
  const rows = await query(
    `select * from complaints where status = any($1::text[]) and sla_due_at < now() and escalation_level < $2 order by created_at`,
    [OPEN_STATUSES, maxLevel],
  );
  return rows.map(toComplaint);
}

export async function openLoad(officerId) {
  return (
    await one('select count(*)::int as n from complaints where assigned_to = $1 and status = any($2::text[])', [
      officerId,
      OPEN_STATUSES,
    ])
  ).n;
}

export async function openLoadByOfficer() {
  const rows = await query(
    `select assigned_to, count(*)::int as n from complaints
     where assigned_to is not null and status = any($1::text[]) group by assigned_to`,
    [OPEN_STATUSES],
  );
  return Object.fromEntries(rows.map((r) => [r.assigned_to, r.n]));
}

export async function complaintCountsForService(serviceId) {
  return one(
    `select count(*)::int as total, count(*) filter (where status = any($2::text[]))::int as open
     from complaints where service_id = $1`,
    [serviceId, OPEN_STATUSES],
  );
}

export async function countComplaints() {
  return (await one('select count(*)::int as n from complaints')).n;
}
