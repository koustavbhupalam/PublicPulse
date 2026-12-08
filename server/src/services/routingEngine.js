// Public Pulse Engine: decides where a complaint goes using
// LOCATION (jurisdiction) + DEPARTMENT (category rule) + SEVERITY (SLA / escalation).
import { activeRulesFor, getRule } from '../models/routingRules.js';
import { activeOfficersWithDesignation, activeAdminIds } from '../models/users.js';
import { saveComplaint, openLoad } from '../models/complaints.js';
import { DEFAULT_SLA_HOURS } from '../constants.js';
import { notify, logUpdate } from './notify.js';

const norm = (s) => String(s || '').trim().toLowerCase();

/**
 * Score a rule against a complaint. Returns -1 when the rule does not apply.
 * A specific field (subType / state / district / ward) must match when set;
 * every matching specific field makes the rule more preferred.
 */
export function scoreRule(rule, { category, subType, location = {} }) {
  if (!rule.active || rule.category !== category) return -1;
  let score = 0;
  if (rule.subType) {
    if (norm(rule.subType) !== norm(subType)) return -1;
    score += 8;
  }
  const j = rule.jurisdiction || {};
  for (const [field, weight] of [['ward', 4], ['district', 2], ['state', 1]]) {
    if (j[field]) {
      if (norm(j[field]) !== norm(location[field])) return -1;
      score += weight;
    }
  }
  return score;
}

export async function findRule(input) {
  const rules = await activeRulesFor(input.category);
  let best = null;
  let bestScore = -1;
  for (const r of rules) {
    const s = scoreRule(r, input);
    if (s > bestScore) {
      best = r;
      bestScore = s;
    }
  }
  return best;
}

/** Officer with this designation covering the location; prefers ward match, then lowest open workload. */
export async function findOfficer(designation, location = {}) {
  if (!designation) return null;
  const officers = await activeOfficersWithDesignation(designation);
  const eligible = officers
    .map((o) => {
      const j = o.jurisdiction || {};
      if (j.state && location.state && norm(j.state) !== norm(location.state)) return null;
      if (j.district && location.district && norm(j.district) !== norm(location.district)) return null;
      if (j.ward && norm(j.ward) !== norm(location.ward)) return null;
      return { officer: o, specificity: (j.ward ? 4 : 0) + (j.district ? 2 : 0) + (j.state ? 1 : 0) };
    })
    .filter(Boolean);
  if (!eligible.length) return null;
  const loads = await Promise.all(
    eligible.map((e) => openLoad(e.officer._id)),
  );
  eligible.forEach((e, i) => (e.load = loads[i]));
  eligible.sort((a, b) => b.specificity - a.specificity || a.load - b.load);
  return eligible[0].officer;
}

/** Dry run used by the admin "Test route" tool and by routeComplaint. */
export async function previewRoute(input) {
  const rule = await findRule(input);
  if (!rule) return { rule: null, officer: null, escalationOfficer: null, slaHours: null };
  const severity = input.severity || 'medium';
  const slaHours = rule.slaHours?.[severity] ?? DEFAULT_SLA_HOURS[severity];
  const [officer, escalationOfficer] = await Promise.all([
    findOfficer(rule.primaryRole, input.location),
    findOfficer(rule.escalationRole, input.location),
  ]);
  return { rule, officer, escalationOfficer, slaHours };
}

/** Route a freshly inserted complaint (plain object). Mutates and saves it, writes timeline + notifications. */
export async function routeComplaint(complaint) {
  await logUpdate(complaint, { status: 'SUBMITTED', note: 'Complaint received. Confirmation sent to citizen.' });
  await notify(complaint.citizen, `Your complaint ${complaint.code} has been received.`, complaint._id);

  complaint.status = 'IN_REVIEW';
  const { rule, officer, escalationOfficer, slaHours } = await previewRoute(complaint);

  if (!rule) {
    await saveComplaint(complaint);
    await logUpdate(complaint, { note: 'No routing rule matched. Waiting for admin to assign.' });
    await notifyAdmins(`Complaint ${complaint.code} needs manual routing (no rule for ${complaint.category}).`, complaint._id);
    return complaint;
  }

  complaint.department = rule.department;
  complaint.primaryRole = rule.primaryRole;
  complaint.escalationRole = rule.escalationRole;
  complaint.routingRule = rule._id;
  complaint.slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000);
  await logUpdate(complaint, { note: `Classified to ${rule.department} department (SLA ${slaHours}h).` });

  if (!officer) {
    await saveComplaint(complaint);
    await notifyAdmins(`Complaint ${complaint.code}: no ${rule.primaryRole} covers ${complaint.location?.ward || 'this area'}.`, complaint._id);
    return complaint;
  }

  complaint.assignedTo = officer._id;
  complaint.status = 'ASSIGNED';
  await saveComplaint(complaint);
  await logUpdate(complaint, { type: 'assignment', note: `Assigned to ${officer.name} (${officer.designation}).` });
  await notify(officer._id, `New ${complaint.severity} complaint ${complaint.code}: ${complaint.title}`, complaint._id);
  await notify(complaint.citizen, `${complaint.code} assigned to ${officer.designation}.`, complaint._id);

  // SEVERITY: critical issues go straight to the escalation authority as well.
  if (complaint.severity === 'critical' && escalationOfficer) {
    await escalateComplaint(complaint, 'Critical severity: escalation authority informed immediately.', escalationOfficer);
  }
  return complaint;
}

export async function escalateComplaint(complaint, reason, escalationOfficer) {
  const target = escalationOfficer || (await findOfficer(complaint.escalationRole, complaint.location));
  complaint.escalationLevel = (complaint.escalationLevel || 0) + 1;
  complaint.escalatedAt = new Date();
  if (target) complaint.escalatedTo = target._id;
  // Give the escalation authority a fresh SLA window so the job doesn't re-fire every minute.
  const rule = complaint.routingRule ? await getRule(complaint.routingRule) : null;
  const hours = rule?.slaHours?.[complaint.severity] ?? DEFAULT_SLA_HOURS[complaint.severity] ?? 72;
  complaint.slaDueAt = new Date(Date.now() + hours * 3600 * 1000);
  await saveComplaint(complaint);

  const who = target ? `${target.name} (${target.designation})` : 'admin (no escalation officer found)';
  await logUpdate(complaint, { type: 'escalation', note: `Escalated to level ${complaint.escalationLevel}: ${who}. ${reason}` });
  if (target) await notify(target._id, `Escalated: ${complaint.code} (${complaint.title}). ${reason}`, complaint._id);
  else await notifyAdmins(`Escalation for ${complaint.code} has no ${complaint.escalationRole}.`, complaint._id);
  await notify(complaint.citizen, `${complaint.code} escalated to ${target?.designation || 'senior authority'}.`, complaint._id);
  if (complaint.assignedTo) await notify(complaint.assignedTo, `${complaint.code} was escalated: ${reason}`, complaint._id);
  return complaint;
}

async function notifyAdmins(message, complaintId) {
  const admins = await activeAdminIds();
  await Promise.all(admins.map((adminId) => notify(adminId, message, complaintId)));
}
