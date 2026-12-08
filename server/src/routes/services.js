import { Router } from 'express';
import { listServices, getService, createService, updateService, deleteService } from '../models/services.js';
import { ratingsForService } from '../models/ratings.js';
import { complaintCountsForService } from '../models/complaints.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, requireFields } from '../middleware/error.js';
import { CATEGORY_KEYS } from '../constants.js';

const router = Router();

// Public directory of services with their ratings.
router.get('/', async (req, res) => {
  const { category, q, ward, sort = 'rating' } = req.query;
  res.json({
    items: await listServices({
      category: category && CATEGORY_KEYS.includes(category) ? category : undefined,
      ward: ward ? String(ward) : undefined,
      q: q ? String(q) : undefined,
      sort: String(sort),
    }),
  });
});

router.get('/:id', async (req, res) => {
  const service = await getService(req.params.id);
  if (!service) throw new HttpError(404, 'Service not found.');
  const [ratings, counts] = await Promise.all([ratingsForService(service._id), complaintCountsForService(service._id)]);
  res.json({ service, ratings, openComplaints: counts.open, totalComplaints: counts.total });
});

router.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  requireFields(req.body, ['name', 'category']);
  if (!CATEGORY_KEYS.includes(req.body.category)) throw new HttpError(400, 'Unknown category.');
  res.status(201).json({ service: await createService(req.body) });
});

router.patch('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  if (req.body.category !== undefined && !CATEGORY_KEYS.includes(req.body.category)) throw new HttpError(400, 'Unknown category.');
  const service = await updateService(req.params.id, req.body);
  if (!service) throw new HttpError(404, 'Service not found.');
  res.json({ service });
});

// Ratings go with the service (ON DELETE CASCADE); complaints keep their history (service set to null).
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  if (!(await deleteService(req.params.id))) throw new HttpError(404, 'Service not found.');
  res.json({ ok: true });
});

export default router;
