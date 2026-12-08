import { Router } from 'express';
import {
  insertComplaint,
  saveComplaint,
  getComplaint,
  getComplaintPopulated,
  listComplaints,
} from '../models/complaints.js';
import { findUserById } from '../models/users.js';
import { updatesFor } from '../models/activity.js';
import { idOf, isId } from '../models/sql.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { HttpError, requireFields } from '../middleware/error.js';
import { uploadPhotos } from '../middleware/upload.js';
import { routeComplaint, escalateComplaint } from '../services/routingEngine.js';
import { notify, logUpdate } from '../services/notify.js';
import { AUTHORITY_TRANSITIONS, CATEGORY_KEYS, OPEN_STATUSES, SEVERITIES, STATUSES } from '../constants.js';
import { DEFAULT_DISTRICT, DEFAULT_STATE, nearestWard } from '../cityData.js';

const router = Router();
router.use(requireAuth);

function parseLocation(raw) {
  let loc = raw;
  if (typeof raw === 'string') {
    try {
      loc = JSON.parse(raw);
    } catch {
      throw new HttpError(400, 'location must be a JSON object.');
    }
  }
  loc = loc || {};
  const lat = loc.lat === '' || loc.lat == null ? undefined : Number(loc.lat);
  const lng = loc.lng === '' || loc.lng == null ? undefined : Number(loc.lng);
  if ((lat !== undefined && Number.isNaN(lat)) || (lng !== undefined && Number.isNaN(lng))) {
    throw new HttpError(400, 'location.lat and location.lng must be numbers.');
  }
  const ward = loc.ward || nearestWard(lat, lng)?.name || '';
  if (!ward && !loc.address) throw new HttpError(400, 'Please pick a location on the map or choose a ward.');
  return {
    address: loc.address || '',
    ward,
    district: loc.district || DEFAULT_DISTRICT,
    state: loc.state || DEFAULT_STATE,
    lat,
    lng,
  };
}

/** Can this user see this complaint? */
function canView(user, c) {
  if (user.role === 'admin') return true;
  const me = String(user._id);
  if (user.role === 'citizen') return idOf(c.citizen) === me;
  return idOf(c.assignedTo) === me || idOf(c.escalatedTo) === me;
}

async function load(id) {
  const c = await getComplaint(id);
  if (!c) throw new HttpError(404, 'Complaint not found.');
  return c;
}

// Citizen submits a complaint -> routing engine runs immediately.
router.post('/', requireRole('citizen'), uploadPhotos, async (req, res) => {
  requireFields(req.body, ['category', 'title', 'description']);
  const { category, subType, title, description, severity = 'medium', service } = req.body;
  if (!CATEGORY_KEYS.includes(category)) throw new HttpError(400, `Unknown category "${category}".`);
  if (!SEVERITIES.includes(severity)) throw new HttpError(400, `Severity must be one of ${SEVERITIES.join(', ')}.`);
  if (String(title).trim().length > 140) throw new HttpError(400, 'Title must be 140 characters or fewer.');
  if (String(description).length > 3000) throw new HttpError(400, 'Description must be 3000 characters or fewer.');
  const complaint = await insertComplaint({
    citizen: req.user._id,
    category,
    subType: subType || '',
    title,
    description,
    severity,
    service: isId(service) ? service : undefined,
    location: parseLocation(req.body.location),
    photos: (req.files || []).map((f) => `/uploads/${f.filename}`),
  });
  await routeComplaint(complaint);
  res.status(201).json({ complaint: await getComplaintPopulated(complaint._id) });
});

// List: citizen -> own, authority -> assigned/escalated to me, admin -> all.
router.get('/', async (req, res) => {
  const { status, category, severity, ward, q, overdue, escalated, page = 1, limit = 20 } = req.query;
  const filters = {};
  if (req.user.role === 'citizen') filters.citizen = req.user._id;
  if (req.user.role === 'authority') filters.officer = req.user._id;
  if (status === 'OPEN') filters.statusIn = OPEN_STATUSES;
  else if (status && STATUSES.includes(status)) filters.status = status;
  if (category && CATEGORY_KEYS.includes(category)) filters.category = category;
  if (severity && SEVERITIES.includes(severity)) filters.severity = severity;
  if (ward) filters.ward = String(ward);
  if (overdue === '1') filters.overdue = true;
  if (escalated === '1') filters.escalated = true;
  if (q) filters.q = String(q);
  const size = Math.min(Number(limit) || 20, 100);
  const pageNo = Math.max(Number(page) || 1, 1);
  const { items, total } = await listComplaints(filters, { limit: size, offset: (pageNo - 1) * size });
  res.json({ items, total, page: pageNo, pages: Math.ceil(total / size) });
});

router.get('/:id', async (req, res) => {
  const c = await getComplaintPopulated(req.params.id);
  if (!c) throw new HttpError(404, 'Complaint not found.');
  if (!canView(req.user, c)) throw new HttpError(403, 'You do not have access to this complaint.');
  res.json({ complaint: c, updates: await updatesFor(c._id, { populateBy: true }) });
});

// Authority/admin moves the lifecycle forward.
router.patch('/:id/status', requireRole('authority', 'admin'), async (req, res) => {
  requireFields(req.body, ['status']);
  const { status, note = '' } = req.body;
  const c = await load(req.params.id);
  if (!canView(req.user, c)) throw new HttpError(403, 'This complaint is not assigned to you.');
  if (!STATUSES.includes(status)) throw new HttpError(400, `Unknown status "${status}".`);
  if (req.user.role === 'authority' && !(AUTHORITY_TRANSITIONS[c.status] || []).includes(status)) {
    throw new HttpError(400, `Cannot move from ${c.status} to ${status}.`);
  }
  if (status === 'REJECTED' && !note.trim()) throw new HttpError(400, 'Please give a reason when rejecting.');
  c.status = status;
  if (status === 'RESOLVED') c.resolvedAt = new Date();
  await saveComplaint(c);
  await logUpdate(c, { status, note, by: req.user._id });
  const label = status.replace('_', ' ').toLowerCase();
  await notify(c.citizen, `${c.code} is now ${label}${note ? `: ${note}` : '.'}`, c._id);
  res.json({ complaint: await getComplaintPopulated(c._id) });
});

// Admin assigns manually (e.g. when no officer matched).
router.patch('/:id/assign', requireRole('admin'), async (req, res) => {
  requireFields(req.body, ['officerId']);
  const [c, officer] = await Promise.all([load(req.params.id), findUserById(req.body.officerId)]);
  if (!officer || officer.role !== 'authority') throw new HttpError(400, 'Pick an authority user to assign.');
  c.assignedTo = officer._id;
  if (['SUBMITTED', 'IN_REVIEW'].includes(c.status)) c.status = 'ASSIGNED';
  if (!c.department) c.department = officer.department;
  await saveComplaint(c);
  await logUpdate(c, { type: 'assignment', note: `Manually assigned to ${officer.name} (${officer.designation}).`, by: req.user._id });
  await notify(officer._id, `Assigned to you: ${c.code} (${c.title})`, c._id);
  await notify(c.citizen, `${c.code} assigned to ${officer.designation}.`, c._id);
  res.json({ complaint: await getComplaintPopulated(c._id) });
});

router.post('/:id/escalate', requireRole('admin'), async (req, res) => {
  const c = await load(req.params.id);
  if (!OPEN_STATUSES.includes(c.status)) throw new HttpError(400, 'Only open complaints can be escalated.');
  await escalateComplaint(c, req.body?.reason || 'Escalated manually by admin.');
  res.json({ complaint: await getComplaintPopulated(c._id) });
});

// Citizen rates how their complaint was handled.
router.post('/:id/feedback', requireRole('citizen'), async (req, res) => {
  const score = Number(req.body.score);
  if (!(score >= 1 && score <= 5)) throw new HttpError(400, 'Score must be between 1 and 5.');
  const c = await load(req.params.id);
  if (idOf(c.citizen) !== String(req.user._id)) throw new HttpError(403, 'Only the reporter can give feedback.');
  if (c.status !== 'RESOLVED') throw new HttpError(400, 'Feedback is possible once the complaint is resolved.');
  c.citizenFeedback = { score: Math.round(score), comment: req.body.comment || '' };
  await saveComplaint(c);
  await logUpdate(c, { type: 'feedback', note: `Citizen rated the resolution ${score}/5. ${req.body.comment || ''}`.trim(), by: req.user._id });
  if (c.assignedTo) await notify(c.assignedTo, `Citizen rated ${c.code} ${score}/5.`, c._id);
  res.json({ complaint: await getComplaintPopulated(c._id) });
});

export default router;
