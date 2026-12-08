import bcrypt from 'bcryptjs';
import { query, one } from '../db/index.js';
import { updateRow, insertRow, isId } from './sql.js';

/** Row -> API shape (never includes the password hash or raw OTP code). */
export function toUser(r) {
  if (!r) return null;
  return {
    _id: r.id,
    name: r.name,
    email: r.email,
    phone: r.phone,
    role: r.role,
    designation: r.designation,
    department: r.department,
    jurisdiction: { state: r.j_state, district: r.j_district, ward: r.j_ward },
    active: r.active,
    emailVerified: Boolean(r.email_verified),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Narrow a user to the fields a populated reference exposed before (e.g. complaint.assignedTo). */
export function pickUser(u, fields) {
  if (!u) return null;
  const out = { _id: u._id };
  for (const f of fields) out[f] = u[f];
  return out;
}

const jur = (j = {}) => ({ j_state: j?.state, j_district: j?.district, j_ward: j?.ward });

export async function findUserById(id) {
  if (!isId(id)) return null;
  return toUser(await one('select * from users where id = $1', [id]));
}

export async function findUsersByIds(ids) {
  const list = [...new Set(ids.filter(isId))];
  if (!list.length) return new Map();
  const rows = await query('select * from users where id = any($1::uuid[])', [list]);
  return new Map(rows.map((r) => [r.id, toUser(r)]));
}

export async function emailExists(email) {
  return Boolean(await one('select 1 from users where email = $1', [String(email).toLowerCase().trim()]));
}

/** Returns { user, passwordHash, verificationCode, verificationExpiresAt } or null. */
export async function findUserForLogin(email) {
  const r = await one('select * from users where email = $1', [String(email).toLowerCase().trim()]);
  return r
    ? {
        user: toUser(r),
        passwordHash: r.password_hash,
        verificationCode: r.verification_code,
        verificationExpiresAt: r.verification_expires_at,
      }
    : null;
}

export const checkPassword = (password, hash) => bcrypt.compare(String(password), hash);

export async function createUser({
  name,
  email,
  phone,
  role = 'citizen',
  designation,
  department,
  jurisdiction,
  password,
  emailVerified = false,
  verificationCode = null,
  verificationExpiresAt = null,
}) {
  const r = await insertRow('users', {
    name: String(name).trim(),
    email: String(email).toLowerCase().trim(),
    phone: phone ?? undefined,
    password_hash: await bcrypt.hash(String(password), 10),
    role,
    designation: designation ?? undefined,
    department: department ?? undefined,
    ...jur(jurisdiction),
    email_verified: Boolean(emailVerified),
    verification_code: verificationCode ?? null,
    verification_expires_at: verificationExpiresAt ?? null,
  });
  return toUser(r);
}

export async function updateUser(
  id,
  {
    name,
    phone,
    designation,
    department,
    jurisdiction,
    active,
    role,
    password,
    emailVerified,
    verificationCode,
    verificationExpiresAt,
  }
) {
  const r = await updateRow('users', id, {
    name,
    phone,
    designation,
    department,
    ...(jurisdiction ? jur(jurisdiction) : {}),
    active,
    role,
    password_hash: password ? await bcrypt.hash(String(password), 10) : undefined,
    email_verified: emailVerified !== undefined ? Boolean(emailVerified) : undefined,
    verification_code: verificationCode !== undefined ? verificationCode : undefined,
    verification_expires_at: verificationExpiresAt !== undefined ? verificationExpiresAt : undefined,
  });
  return toUser(r);
}

export async function listUsers({ role } = {}) {
  const rows = role
    ? await query('select * from users where role = $1 order by role, name', [role])
    : await query('select * from users order by role, name');
  return rows.map(toUser);
}

export async function activeOfficersWithDesignation(designation) {
  const rows = await query("select * from users where role = 'authority' and active and designation = $1", [designation]);
  return rows.map(toUser);
}

export async function activeAdminIds() {
  return (await query("select id from users where role = 'admin' and active")).map((r) => r.id);
}

export async function countUsers() {
  return (await one('select count(*)::int as n from users')).n;
}
