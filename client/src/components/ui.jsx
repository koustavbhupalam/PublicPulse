import { Loader2, AlertTriangle, Inbox, Star } from 'lucide-react';
import { STATUS_META, SEVERITY_META, CATEGORY_META, slaInfo } from '../lib/format';
import { NumberTicker, motion } from './fx/motion';

export function Spinner({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-2 py-10 text-sm text-ink-500 ${className}`}>
      <Loader2 className="h-5 w-5 animate-spin" /> {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="card flex flex-col items-center gap-3 p-8 text-center">
      <AlertTriangle className="h-8 w-8 text-rose-500" />
      <p className="text-sm text-ink-700">{message}</p>
      {onRetry && (
        <button className="btn-secondary" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', children, icon: Icon = Inbox }) {
  return (
    <div className="card flex flex-col items-center gap-2 p-10 text-center">
      <Icon className="h-9 w-9 text-ink-300" />
      <p className="font-semibold text-ink-700">{title}</p>
      {children && <div className="text-sm text-ink-500">{children}</div>}
    </div>
  );
}

/** Wraps the loading / error / content states of an async view. */
export function Async({ loading, error, onRetry, children }) {
  if (loading) return <Spinner />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  return children;
}

export const Badge = ({ className = '', children }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>
    {children}
  </span>
);

export const StatusBadge = ({ status }) => <Badge className={STATUS_META[status]?.cls}>{STATUS_META[status]?.label || status}</Badge>;
export const SeverityBadge = ({ severity }) => <Badge className={SEVERITY_META[severity]?.cls}>{SEVERITY_META[severity]?.label || severity}</Badge>;
export function SlaBadge({ complaint }) {
  const s = slaInfo(complaint);
  return s ? <Badge className={s.cls}>{s.text}</Badge> : null;
}
export const EscalationBadge = ({ level }) =>
  level > 0 ? <Badge className="bg-fuchsia-100 text-fuchsia-700">Escalated L{level}</Badge> : null;

export function CategoryIcon({ category, size = 'h-10 w-10' }) {
  const m = CATEGORY_META[category] || CATEGORY_META.OTHER;
  const Icon = m.icon;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl ${m.color} ${size}`}>
      <Icon className="h-1/2 w-1/2" />
    </span>
  );
}

export function Stars({ value = 0, onChange, size = 'h-5 w-5' }) {
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!onChange}
          onClick={() => onChange?.(n)}
          className={onChange ? 'cursor-pointer transition hover:scale-110' : 'cursor-default'}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
        >
          <Star className={`${size} ${n <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
        </button>
      ))}
    </div>
  );
}

export function KpiCard({ label, value, sub, icon: Icon, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    violet: 'bg-violet-50 text-violet-700',
  };
  return (
    <motion.div
      className="card flex items-start gap-4 p-5 transition-shadow hover:shadow-lg"
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
    >
      {Icon && (
        <span className={`rounded-xl p-2.5 ${tones[tone]}`}>
          <Icon className="h-5 w-5" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-sm text-ink-500">{label}</p>
        <p className="mt-0.5 font-display text-[26px] font-bold tracking-tight">
          <NumberTicker value={value} />
        </p>
        {sub && <p className="mt-0.5 text-xs text-ink-500">{sub}</p>}
      </div>
    </motion.div>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" onClick={onClose}>
      <div className={`card max-h-[90vh] w-full overflow-y-auto p-6 ${wide ? 'max-w-3xl' : 'max-w-lg'}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button className="btn-ghost px-2 py-1" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
