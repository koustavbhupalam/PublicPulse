import { addNotification, addUpdate } from '../models/activity.js';
import { idOf } from '../models/sql.js';

// In-app notification (stands in for email/SMS in this prototype).
export async function notify(userId, message, complaintId) {
  if (!userId) return null;
  return addNotification({ user: idOf(userId), message, complaint: complaintId });
}

export async function logUpdate(complaint, { status = complaint.status, type = 'status', note = '', by } = {}) {
  return addUpdate({ complaint: complaint._id, status, type, note, by: idOf(by) });
}
