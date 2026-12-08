// Complaint timeline (complaint_updates) and in-app notifications.
import { query, one } from '../db/index.js';
import { insertRow, isId } from './sql.js';
import { findUsersByIds, pickUser } from './users.js';

function toUpdate(r) {
  return {
    _id: r.id,
    complaint: r.complaint_id,
    status: r.status,
    type: r.type,
    note: r.note,
    by: r.by_user,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function addUpdate({ complaint, status, type = 'status', note = '', by }) {
  return toUpdate(
    await insertRow('complaint_updates', { complaint_id: complaint, status, type, note, by_user: by || undefined }),
  );
}

export async function updatesFor(complaintId, { populateBy = false } = {}) {
  const rows = (await query('select * from complaint_updates where complaint_id = $1 order by created_at asc', [complaintId])).map(
    toUpdate,
  );
  if (!populateBy) return rows;
  const users = await findUsersByIds(rows.map((u) => u.by).filter(Boolean));
  return rows.map((u) => ({ ...u, by: pickUser(users.get(u.by), ['name', 'role', 'designation']) }));
}

function toNotification(r) {
  return { _id: r.id, user: r.user_id, message: r.message, complaint: r.complaint_id, read: r.read, createdAt: r.created_at };
}

export async function addNotification({ user, message, complaint }) {
  return toNotification(await insertRow('notifications', { user_id: user, message, complaint_id: complaint || undefined }));
}

export async function notificationsFor(userId, limit = 30) {
  const [rows, unread] = await Promise.all([
    query('select * from notifications where user_id = $1 order by created_at desc limit $2', [userId, limit]),
    one('select count(*)::int as n from notifications where user_id = $1 and not read', [userId]),
  ]);
  return { items: rows.map(toNotification), unread: unread.n };
}

export async function markAllRead(userId) {
  await query('update notifications set read = true, updated_at = now() where user_id = $1 and not read', [userId]);
}

export async function markRead(userId, id) {
  if (!isId(id)) return;
  await query('update notifications set read = true, updated_at = now() where id = $1 and user_id = $2', [id, userId]);
}

export async function countNotificationsFor(userId) {
  return (await one('select count(*)::int as n from notifications where user_id = $1', [userId])).n;
}
