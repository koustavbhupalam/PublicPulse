import { overdueOpenComplaints } from '../models/complaints.js';
import { escalateComplaint } from './routingEngine.js';

export const MAX_ESCALATION_LEVEL = 2;

/** Escalate every open complaint past its SLA. Returns the escalated complaint codes. */
export async function runEscalation() {
  const overdue = await overdueOpenComplaints(MAX_ESCALATION_LEVEL);
  const codes = [];
  for (const c of overdue) {
    await escalateComplaint(c, 'SLA breached without resolution.');
    codes.push(c.code);
  }
  return codes;
}

export function startEscalationJob(intervalMs = Number(process.env.ESCALATION_INTERVAL_MS) || 60000) {
  const timer = setInterval(async () => {
    try {
      const codes = await runEscalation();
      if (codes.length) console.log(`[escalation] escalated ${codes.join(', ')}`);
    } catch (err) {
      console.error('[escalation] job failed:', err.message);
    }
  }, intervalMs);
  timer.unref();
  return timer;
}
