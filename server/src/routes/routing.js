import { Router } from 'express';
import { listRules, createRule, updateRule, deleteRule } from '../models/routingRules.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, requireFields } from '../middleware/error.js';
import { previewRoute } from '../services/routingEngine.js';
import { CATEGORY_KEYS } from '../constants.js';
import { DEFAULT_DISTRICT, DEFAULT_STATE } from '../cityData.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/', async (_req, res) => {
  res.json({ items: await listRules() });
});

router.post('/', async (req, res) => {
  requireFields(req.body, ['category', 'department', 'primaryRole', 'escalationRole']);
  if (!CATEGORY_KEYS.includes(req.body.category)) throw new HttpError(400, 'Unknown category.');
  res.status(201).json({ rule: await createRule(req.body) });
});

router.patch('/:id', async (req, res) => {
  if (req.body.category !== undefined && !CATEGORY_KEYS.includes(req.body.category)) throw new HttpError(400, 'Unknown category.');
  const rule = await updateRule(req.params.id, req.body);
  if (!rule) throw new HttpError(404, 'Routing rule not found.');
  res.json({ rule });
});

router.delete('/:id', async (req, res) => {
  if (!(await deleteRule(req.params.id))) throw new HttpError(404, 'Routing rule not found.');
  res.json({ ok: true });
});

// "Where would this complaint go?" without creating it.
router.post('/preview', async (req, res) => {
  requireFields(req.body, ['category']);
  if (!CATEGORY_KEYS.includes(req.body.category)) throw new HttpError(400, 'Unknown category.');
  const location = { district: DEFAULT_DISTRICT, state: DEFAULT_STATE, ...(req.body.location || {}) };
  const result = await previewRoute({ ...req.body, location });
  res.json(result);
});

export default router;
