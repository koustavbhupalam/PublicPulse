import { Router } from 'express';
import { notificationsFor, markAllRead, markRead } from '../models/activity.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  res.json(await notificationsFor(req.user._id));
});

router.patch('/read-all', async (req, res) => {
  await markAllRead(req.user._id);
  res.json({ ok: true });
});

router.patch('/:id/read', async (req, res) => {
  await markRead(req.user._id, req.params.id);
  res.json({ ok: true });
});

export default router;
