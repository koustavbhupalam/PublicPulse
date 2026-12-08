import { Router } from 'express';
import { createUser, emailExists, findUserForLogin, checkPassword, updateUser } from '../models/users.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { HttpError, requireFields } from '../middleware/error.js';
import { sendVerificationEmail } from '../../sendEmail.js';

const router = Router();

function generateOtp() {
  return {
    code: String(Math.floor(100000 + Math.random() * 900000)),
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
  };
}

router.post('/register', async (req, res) => {
  requireFields(req.body, ['name', 'email', 'password']);
  const { name, email, password, phone, ward } = req.body;
  if (String(password).length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  if (await emailExists(email)) throw new HttpError(409, 'An account with this email already exists.');

  const { code, expiresAt } = generateOtp();

  // Public sign-up is always a citizen; authorities are created by an admin.
  const user = await createUser({
    name,
    email,
    phone,
    password,
    role: 'citizen',
    jurisdiction: { ward: ward || '' },
    emailVerified: false,
    verificationCode: code,
    verificationExpiresAt: expiresAt,
  });

  await sendVerificationEmail({ to: user.email || email, code });

  res.status(201).json({
    requiresVerification: true,
    email: user.email || email,
    message: 'Verification code sent to your email.',
  });
});

router.post('/verify-email', async (req, res) => {
  requireFields(req.body, ['email', 'code']);
  const email = String(req.body.email).trim().toLowerCase();
  const code = String(req.body.code).trim();

  const found = await findUserForLogin(email);
  if (!found || !found.user) {
    throw new HttpError(400, 'Invalid email or verification code.');
  }

  const user = found.user;
  if (user.emailVerified) {
    throw new HttpError(400, 'Email is already verified. Please log in.');
  }

  if (!found.verificationCode || found.verificationCode !== code) {
    throw new HttpError(400, 'Incorrect verification code.');
  }

  if (!found.verificationExpiresAt || new Date(found.verificationExpiresAt) <= new Date()) {
    throw new HttpError(400, 'Verification code has expired. Please request a new one.');
  }

  const verifiedUser = await updateUser(user._id, {
    emailVerified: true,
    verificationCode: null,
    verificationExpiresAt: null,
  });

  res.json({ token: signToken(verifiedUser), user: verifiedUser });
});

router.post('/resend-verification', async (req, res) => {
  requireFields(req.body, ['email']);
  const email = String(req.body.email).trim().toLowerCase();

  const found = await findUserForLogin(email);
  if (!found || !found.user) {
    throw new HttpError(400, 'Account not found.');
  }

  if (found.user.emailVerified) {
    throw new HttpError(400, 'Email is already verified.');
  }

  const { code, expiresAt } = generateOtp();
  await updateUser(found.user._id, {
    verificationCode: code,
    verificationExpiresAt: expiresAt,
  });

  await sendVerificationEmail({ to: found.user.email, code });

  res.json({ ok: true, message: 'A new verification code has been sent.' });
});

router.post('/login', async (req, res) => {
  requireFields(req.body, ['email', 'password']);
  const found = await findUserForLogin(req.body.email);
  if (!found || !(await checkPassword(req.body.password, found.passwordHash))) {
    throw new HttpError(401, 'Invalid email or password.');
  }
  if (!found.user.active) throw new HttpError(403, 'This account is disabled. Contact the administrator.');
  if (!found.user.emailVerified) {
    return res.status(403).json({
      error: 'Please verify your email before logging in.',
      code: 'EMAIL_NOT_VERIFIED',
      email: found.user.email,
    });
  }
  res.json({ token: signToken(found.user), user: found.user });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));

router.patch('/me', requireAuth, async (req, res) => {
  const { name, phone } = req.body;
  const user = await updateUser(req.user._id, { name: name || undefined, phone });
  res.json({ user });
});

export default router;
