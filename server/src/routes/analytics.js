import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as analytics from '../services/analytics.js';
import { runEscalation } from '../services/escalationJob.js';

const router = Router();

// Public transparency dashboard: anyone can see how services are performing.
router.get('/overview', async (req, res) => {
  const days = Math.min(Number(req.query.days) || 30, 180);
  const [summary, byCategory, byDepartment, byStatus, trend, hotspots, rankings] = await Promise.all([
    analytics.summary(),
    analytics.byCategory(),
    analytics.byDepartment(),
    analytics.byStatus(),
    analytics.trend(days),
    analytics.hotspots(),
    analytics.serviceRankings(),
  ]);
  res.json({ summary, byCategory, byDepartment, byStatus, trend, hotspots, rankings });
});

// Personal numbers for the logged-in citizen or officer.
router.get('/mine', requireAuth, async (req, res) => {
  const u = req.user;
  const scope = u.role === 'citizen' ? { citizen: u._id } : u.role === 'authority' ? { officer: u._id } : {};
  const [summary, byStatus] = await Promise.all([analytics.summary(scope), analytics.byStatus(scope)]);
  res.json({ summary, byStatus });
});

router.post('/run-escalation', requireAuth, requireRole('admin'), async (_req, res) => {
  const escalated = await runEscalation();
  res.json({ escalated, count: escalated.length });
});

export default router;
