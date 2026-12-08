import { Router } from 'express';
import { upsertRating, ratingsByUser } from '../models/ratings.js';
import { getService, recomputeRating } from '../models/services.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, requireFields } from '../middleware/error.js';

const router = Router();

// Citizen rates a service 1-5 with a written review (one per service; re-rating updates it).
router.post('/', requireAuth, requireRole('citizen'), async (req, res) => {
  requireFields(req.body, ['service', 'score']);
  const score = Number(req.body.score);
  if (!(score >= 1 && score <= 5)) throw new HttpError(400, 'Score must be between 1 and 5.');
  if (!(await getService(req.body.service))) throw new HttpError(404, 'Service not found.');
  const rating = await upsertRating({
    userId: req.user._id,
    serviceId: req.body.service,
    score: Math.round(score),
    review: String(req.body.review || '').slice(0, 1000),
  });
  await recomputeRating(req.body.service);
  res.status(201).json({ rating, service: await getService(req.body.service) });
});

router.get('/mine', requireAuth, async (req, res) => {
  res.json({ items: await ratingsByUser(req.user._id) });
});

export default router;
