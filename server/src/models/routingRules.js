import { query, one } from '../db/index.js';
import { updateRow, insertRow, isId } from './sql.js';

export function toRule(r) {
  if (!r) return null;
  return {
    _id: r.id,
    category: r.category,
    subType: r.sub_type,
    department: r.department,
    jurisdiction: { state: r.j_state, district: r.j_district, ward: r.j_ward },
    primaryRole: r.primary_role,
    escalationRole: r.escalation_role,
    slaHours: { low: r.sla_low, medium: r.sla_medium, high: r.sla_high, critical: r.sla_critical },
    active: r.active,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** API fields -> columns (only those present). */
function columns({ category, subType, department, jurisdiction, primaryRole, escalationRole, slaHours, active }) {
  const n = (v) => (v === undefined || v === null || v === '' ? undefined : Number(v));
  return {
    category,
    sub_type: subType,
    department,
    j_state: jurisdiction?.state,
    j_district: jurisdiction?.district,
    j_ward: jurisdiction?.ward,
    primary_role: primaryRole,
    escalation_role: escalationRole,
    sla_low: n(slaHours?.low),
    sla_medium: n(slaHours?.medium),
    sla_high: n(slaHours?.high),
    sla_critical: n(slaHours?.critical),
    active,
  };
}

export async function listRules() {
  return (await query('select * from routing_rules order by category asc, sub_type desc')).map(toRule);
}

export async function activeRulesFor(category) {
  return (await query('select * from routing_rules where category = $1 and active', [category])).map(toRule);
}

export async function getRule(id) {
  if (!isId(id)) return null;
  return toRule(await one('select * from routing_rules where id = $1', [id]));
}

export async function createRule(fields) {
  return toRule(await insertRow('routing_rules', columns(fields)));
}

export async function updateRule(id, fields) {
  if (!isId(id)) return null;
  return toRule(await updateRow('routing_rules', id, columns(fields)));
}

export async function deleteRule(id) {
  if (!isId(id)) return null;
  return toRule(await one('delete from routing_rules where id = $1 returning *', [id]));
}

export async function countRules() {
  return (await one('select count(*)::int as n from routing_rules')).n;
}
