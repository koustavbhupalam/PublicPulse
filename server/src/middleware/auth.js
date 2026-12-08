import jwt from 'jsonwebtoken';
import { findUserById } from '../models/users.js';
import { HttpError } from './error.js';

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET is not set. Add it to server/.env (see .env.example).');
  return s;
}

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, secret(), { expiresIn: '7d' });
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in to continue.');
  let payload;
  try {
    payload = jwt.verify(token, secret());
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }
  const user = await findUserById(payload.sub);
  if (!user || !user.active) throw new HttpError(401, 'Account not found or disabled.');
  req.user = user;
  next();
}

export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!roles.includes(req.user?.role)) throw new HttpError(403, `This action needs role: ${roles.join(' or ')}.`);
    next();
  };
