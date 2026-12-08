import { Check, AlertOctagon, ArrowUpRight, UserCheck, MessageSquare, Star } from 'lucide-react';
import { LIFECYCLE, STATUS_META, fmtDate } from '../lib/format';

/** Horizontal 5-step lifecycle (Submitted → … → Resolved) from the deck. */
export function LifecycleSteps({ status }) {
  const rejected = status === 'REJECTED';
  const idx = LIFECYCLE.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1">
      {LIFECYCLE.map((s, i) => {
        const done = !rejected && i <= idx;
        const current = !rejected && i === idx;
        return (
          <li key={s} className="flex flex-col items-center text-center">
            <div className="flex w-full items-center">
              <div className={`h-1 flex-1 rounded ${i === 0 ? 'invisible' : done ? 'bg-brand-600' : 'bg-slate-200'}`} />
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                  done ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-400'
                } ${current ? 'ring-4 ring-brand-100' : ''}`}
              >
                {done ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <div className={`h-1 flex-1 rounded ${i === LIFECYCLE.length - 1 ? 'invisible' : done && i < idx ? 'bg-brand-600' : 'bg-slate-200'}`} />
            </div>
            <span className={`mt-1.5 text-[11px] font-medium sm:text-xs ${done ? 'text-ink-900' : 'text-ink-500'}`}>{STATUS_META[s].label}</span>
          </li>
        );
      })}
    </ol>
  );
}

const TYPE_ICON = { escalation: ArrowUpRight, assignment: UserCheck, note: MessageSquare, feedback: Star };

/** Vertical audit trail of every update. */
export default function StatusTimeline({ updates = [] }) {
  return (
    <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6">
      {updates.map((u) => {
        const Icon = u.status === 'REJECTED' ? AlertOctagon : TYPE_ICON[u.type] || Check;
        const tone =
          u.type === 'escalation'
            ? 'bg-fuchsia-600'
            : u.status === 'RESOLVED'
              ? 'bg-emerald-600'
              : u.status === 'REJECTED'
                ? 'bg-rose-600'
                : 'bg-brand-600';
        return (
          <li key={u._id} className="relative">
            <span className={`absolute -left-[35px] flex h-6 w-6 items-center justify-center rounded-full text-white ${tone}`}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="flex flex-wrap items-center gap-x-2 text-sm">
              <span className="font-semibold">{u.type === 'escalation' ? 'Escalated' : u.type === 'feedback' ? 'Citizen feedback' : STATUS_META[u.status]?.label}</span>
              <span className="text-xs text-ink-500">{fmtDate(u.createdAt)}</span>
            </div>
            {u.note && <p className="mt-0.5 text-sm text-ink-700">{u.note}</p>}
            <p className="text-xs text-ink-500">{u.by ? `by ${u.by.name}${u.by.designation ? ` · ${u.by.designation}` : ''}` : 'Public Pulse Engine'}</p>
          </li>
        );
      })}
    </ol>
  );
}
