// Service-performance metrics from the deck: rating, complaint count, resolution time, hotspots.
// `scope` narrows complaints: {} (everything), { citizen: id } or { officer: id } (assigned or escalated to).
import { query } from '../db/index.js';
import { complaintWhere } from '../models/complaints.js';
import { rankedServices } from '../models/services.js';
import { OPEN_STATUSES, CATEGORIES } from '../constants.js';

const round1 = (n) => (n == null ? null : Math.round(Number(n) * 10) / 10);
const RES_HOURS = "extract(epoch from (resolved_at - created_at)) / 3600.0";

/** WHERE for the scope plus extra conditions; OPEN_STATUSES is always $1. */
function scoped(scope, extra = []) {
  const { sql, params } = complaintWhere(scope);
  // Shift the scope's placeholders by one so $1 can hold OPEN_STATUSES.
  const shifted = sql.replace(/\$(\d+)/g, (_, n) => `$${Number(n) + 1}`);
  const conds = [shifted.replace(/^where /, ''), ...extra].filter(Boolean);
  return { where: conds.length ? `where ${conds.join(' and ')}` : '', params: [OPEN_STATUSES, ...params] };
}

const COUNTS = `
  count(*)::int as total,
  (count(*) filter (where status = any($1::text[])))::int as open,
  (count(*) filter (where status = 'RESOLVED'))::int as resolved`;

export async function summary(scope = {}) {
  const { where, params } = scoped(scope);
  const [c] = await query(
    `select ${COUNTS},
       (count(*) filter (where status = 'REJECTED'))::int as rejected,
       (count(*) filter (where escalation_level > 0))::int as escalated,
       (count(*) filter (where status = any($1::text[]) and sla_due_at < now()))::int as overdue,
       (avg(${RES_HOURS}) filter (where status = 'RESOLVED'))::float8 as avg_res
     from complaints ${where}`,
    params,
  );
  const [r] = await query(
    'select avg(avg_rating)::float8 as avg, coalesce(sum(rating_count), 0)::int as count from services where rating_count > 0',
  );
  return {
    total: c.total,
    open: c.open,
    resolved: c.resolved,
    rejected: c.rejected,
    escalated: c.escalated,
    overdue: c.overdue,
    avgResolutionHours: round1(c.avg_res),
    resolutionRate: c.total ? Math.round((c.resolved / c.total) * 100) : 0,
    avgServiceRating: round1(r?.avg),
    totalRatings: r?.count || 0,
  };
}

export async function byCategory(scope = {}) {
  const { where, params } = scoped(scope);
  const [rows, ratingRows] = await Promise.all([
    query(
      `select category, ${COUNTS}, (avg(${RES_HOURS}) filter (where status = 'RESOLVED'))::float8 as avg_res
       from complaints ${where} group by category`,
      params,
    ),
    query('select category, avg(avg_rating)::float8 as avg from services where rating_count > 0 group by category'),
  ]);
  const by = Object.fromEntries(rows.map((r) => [r.category, r]));
  const ratingBy = Object.fromEntries(ratingRows.map((r) => [r.category, round1(r.avg)]));
  return CATEGORIES.map(({ key, label }) => ({
    category: key,
    label,
    total: by[key]?.total || 0,
    open: by[key]?.open || 0,
    resolved: by[key]?.resolved || 0,
    avgResolutionHours: round1(by[key]?.avg_res),
    avgRating: ratingBy[key] ?? null,
  }));
}

export async function byDepartment(scope = {}) {
  const { where, params } = scoped(scope, ["department <> ''"]);
  const rows = await query(
    `select department, ${COUNTS},
       (count(*) filter (where escalation_level > 0))::int as escalated,
       (avg(${RES_HOURS}) filter (where status = 'RESOLVED'))::float8 as avg_res
     from complaints ${where} group by department order by total desc`,
    params,
  );
  return rows.map((r) => ({
    department: r.department,
    total: r.total,
    resolved: r.resolved,
    escalated: r.escalated,
    avgResolutionHours: round1(r.avg_res),
  }));
}

const dayKey = (d) => new Date(d).toISOString().slice(0, 10);

export async function trend(days = 30, scope = {}) {
  const HOUR = 3600 * 1000;
  const since = new Date(Date.now() - days * 24 * HOUR);
  since.setHours(0, 0, 0, 0);
  const { sql, params } = complaintWhere(scope);
  const sinceAt = `$${params.length + 1}`;
  const and = sql ? `${sql} and` : 'where';
  // Bucket by UTC day, matching the keys built below.
  const perDay = (col) =>
    query(
      `select to_char(${col} at time zone 'UTC', 'YYYY-MM-DD') as d, count(*)::int as n
       from complaints ${and} ${col} >= ${sinceAt} group by 1`,
      [...params, since],
    );
  const [submitted, resolved] = await Promise.all([perDay('created_at'), perDay('resolved_at')]);
  const s = Object.fromEntries(submitted.map((r) => [r.d, r.n]));
  const r = Object.fromEntries(resolved.map((x) => [x.d, x.n]));
  const out = [];
  for (let d = new Date(since); d <= new Date(); d = new Date(d.getTime() + 24 * HOUR)) {
    const key = dayKey(d);
    out.push({ date: key, submitted: s[key] || 0, resolved: r[key] || 0 });
  }
  return out;
}

/** Locations with repeated complaints, grouped by ward. */
export async function hotspots(scope = {}) {
  const { where, params } = scoped(scope, ['lat is not null']);
  const rows = await query(
    `select ward, district, ${COUNTS}, avg(lat)::float8 as lat, avg(lng)::float8 as lng,
       mode() within group (order by category) as top_category
     from complaints ${where} group by ward, district order by total desc`,
    params,
  );
  return rows.map((r) => ({
    ward: r.ward || 'Unknown',
    district: r.district,
    total: r.total,
    open: r.open,
    lat: r.lat,
    lng: r.lng,
    topCategory: r.top_category,
  }));
}

export async function serviceRankings(limit = 5) {
  const [top, bottom] = await Promise.all([rankedServices('desc', limit), rankedServices('asc', limit)]);
  return { top, bottom };
}

export async function byStatus(scope = {}) {
  const { sql, params } = complaintWhere(scope);
  const rows = await query(`select status, count(*)::int as n from complaints ${sql} group by status`, params);
  return rows.map((r) => ({ status: r.status, count: r.n }));
}
