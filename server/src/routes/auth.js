import { Router } from 'express';
import { createUser, emailExists, findUserForLogin, checkPassword, updateUser } from '../models/users.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { HttpError, requireFields } from '../middleware/error.js';

const router = Router();

router.post('/register', async (req, res) => {
  requireFields(req.body, ['name', 'email', 'password']);
  const { name, email, password, phone, ward } = req.body;
  if (String(password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  if (await emailExists(email)) throw new HttpError(409, 'An account with this email already exists.');
  // Public sign-up is always a citizen; authorities are created by an admin.
  const user = await createUser({ name, email, phone, password, role: 'citizen', jurisdiction: { ward: ward || '' } });
  res.status(201).json({ token: signToken(user), user });
});

router.post('/login', async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const found = await findUserForLogin(req.body.email);
  if (!found || !(await checkPassword(req.body.password, found.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password.');
  }
  if (!found.user.active) throw new HttpError(403, 'This account is disabled. Contact the administrator.');
  res.json({ token: signToken(found.user), user: found.user });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

router.patch('/me', requireAuth, async (req, res) => {
  const { name, phone } = req.body;
  const user = await updateUser(req.user._id, { name: name || undefined, phone });
  res.json({ user });
});

export default router;
