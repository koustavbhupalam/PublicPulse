import { query, one } from '../db/index.js';

function toRating(r, extra = {}) {
  return {
    _id: r.id,
    user: r.user_id,
    service: r.service_id,
    score: r.score,
    review: r.review,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    ...extra,
  };
}

/** One rating per citizen per service: rating again updates it. */
export async function upsertRating({ userId, serviceId, score, review = '' }) {
  const r = await one(
    `insert into ratings (user_id, service_id, score, review) values ($1, $2, $3, $4)
     on conflict (user_id, service_id) do update set score = excluded.score, review = excluded.review, updated_at = now()
     returning *`,
    [userId, serviceId, score, review],
  );
  return toRating(r);
}

export async function ratingsForService(serviceId, limit = 20) {
  const rows = await query(
    `select r.*, u.name as user_name from ratings r join users u on u.id = r.user_id
     where r.service_id = $1 order by r.updated_at desc limit $2`,
    [serviceId, limit],
  );
  return rows.map((r) => toRating(r, { user: { _id: r.user_id, name: r.user_name } }));
}

export async function ratingsByUser(userId) {
  const rows = await query(
    `select r.*, s.name as s_name, s.category as s_category, s.avg_rating as s_avg
     from ratings r join services s on s.id = r.service_id where r.user_id = $1 order by r.updated_at desc`,
    [userId],
  );
  return rows.map((r) =>
    toRating(r, { service: { _id: r.service_id, name: r.s_name, category: r.s_category, avgRating: r.s_avg } }),
  );
}

export async function countRatings() {
  return (await one('select count(*)::int as n from ratings')).n;
}
