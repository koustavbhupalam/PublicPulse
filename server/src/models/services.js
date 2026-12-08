import { query, one } from '../db/index.js';
import { updateRow, insertRow, isId, likeEscape } from './sql.js';

export function toService(r) {
  if (!r) return null;
  return {
    _id: r.id,
    name: r.name,
    category: r.category,
    description: r.description,
    location: { address: r.address, ward: r.ward, district: r.district, state: r.state, lat: r.lat, lng: r.lng },
    avgRating: r.avg_rating,
    ratingCount: r.rating_count,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const loc = (l) =>
  l
    ? { address: l.address, ward: l.ward, district: l.district, state: l.state, lat: l.lat ?? undefined, lng: l.lng ?? undefined }
    : {};

export async function getService(id) {
  if (!isId(id)) return null;
  return toService(await one('select * from services where id = $1', [id]));
}

export async function findServicesByIds(ids) {
  const list = [...new Set(ids.filter(isId))];
  if (!list.length) return new Map();
  const rows = await query('select * from services where id = any($1::uuid[])', [list]);
  return new Map(rows.map((r) => [r.id, toService(r)]));
}

export async function createService({ name, category, description, location }) {
  return toService(await insertRow('services', { name: String(name).trim(), category, description, ...loc(location) }));
}

export async function updateService(id, { name, category, description, location }) {
  if (!isId(id)) return null;
  return toService(await updateRow('services', id, { name, category, description, ...loc(location) }));
}

export async function deleteService(id) {
  if (!isId(id)) return null;
  return toService(await one('delete from services where id = $1 returning *', [id]));
}

const ORDER = {
  name: 'name asc',
  low: 'avg_rating asc',
  rating: 'avg_rating desc, rating_count desc',
};

export async function listServices({ category, ward, q, sort = 'rating' } = {}) {
  const where = [];
  const params = [];
  if (category) where.push(`category = $${params.push(category)}`);
  if (ward) where.push(`ward = $${params.push(ward)}`);
  if (q) where.push(`name ilike $${params.push(`%${likeEscape(q)}%`)}`);
  const rows = await query(
    `select * from services ${where.length ? `where ${where.join(' and ')}` : ''} order by ${ORDER[sort] || ORDER.rating} limit 200`,
    params,
  );
  return rows.map(toService);
}

/** Recompute the cached average and count from the ratings table. */
export async function recomputeRating(serviceId) {
  await query(
    `update services s set
       avg_rating   = coalesce((select round(avg(score)::numeric, 1)::float8 from ratings where service_id = s.id), 0),
       rating_count = (select count(*)::int from ratings where service_id = s.id),
       updated_at   = now()
     where s.id = $1`,
    [serviceId],
  );
}

export async function rankedServices(direction, limit) {
  const rows = await query(
    `select * from services where rating_count > 0 order by avg_rating ${direction === 'asc' ? 'asc' : 'desc'}, rating_count desc limit $1`,
    [limit],
  );
  return rows.map(toService);
}

export async function countServices() {
  return (await one('select count(*)::int as n from services')).n;
}
