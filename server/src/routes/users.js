import { Router } from 'express';
import { listUsers, createUser, updateUser, findUserById, emailExists } from '../models/users.js';
import { openLoadByOfficer } from '../models/complaints.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, requireFields } from '../middleware/error.js';
import { ROLES } from '../constants.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/', async (req, res) => {
  const role = req.query.role && ROLES.includes(req.query.role) ? req.query.role : undefined;
  // Open workload per authority, for the admin users table.
  const [users, loadBy] = await Promise.all([listUsers({ role }), openLoadByOfficer()]);
  res.json({ items: users.map((u) => ({ ...u, openLoad: loadBy[u._id] || 0 })) });
});

// Admin creates authority (officer) or admin accounts.
router.post('/', async (req, res) => {
  requireFields(req.body, ['name', 'email', 'password', 'role']);
  const { name, email, password, role, designation, department, jurisdiction, phone } = req.body;
  if (!ROLES.includes(role)) throw new HttpError(400, `Role must be one of ${ROLES.join(', ')}.`);
  if (role === 'authority' && !designation) throw new HttpError(400, 'Authorities need a designation (e.g. "Roads Officer").');
  if (await emailExists(email)) throw new HttpError(409, 'An account with this email already exists.');
  res.status(201).json({ user: await createUser({ name, email, password, role, designation, department, jurisdiction, phone }) });
});

router.patch('/:id', async (req, res) => {
  if (!(await findUserById(req.params.id))) throw new HttpError(404, 'User not found.');
  if (req.body.role !== undefined && !ROLES.includes(req.body.role)) throw new HttpError(400, `Role must be one of ${ROLES.join(', ')}.`);
  const { name, designation, department, jurisdiction, phone, active, role, password } = req.body;
  res.json({ user: await updateUser(req.params.id, { name, designation, department, jurisdiction, phone, active, role, password }) });
});

export default router;
