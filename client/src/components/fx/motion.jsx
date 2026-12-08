// Motion effects in the spirit of Magic UI / Aceternity UI, built on framer-motion.
import { useEffect, useRef } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';

const ease = [0.22, 1, 0.36, 1];

/** Fade + rise into view once. */
export function Reveal({ children, delay = 0, y = 24, className = '', as = 'div' }) {
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.7, ease, delay }}
    >
      {children}
    </Tag>
  );
}

/** Children appear one after another. Wrap each child in <StaggerItem>. */
export function Stagger({ children, className = '', gap = 0.08 }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-60px' }}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap } } }}
    >
      {children}
    </motion.div>
  );
}
export function StaggerItem({ children, className = '' }) {
  return (
    <motion.div
      className={className}
      variants={{ hidden: { opacity: 0, y: 24, scale: 0.98 }, show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.6, ease } } }}
    >
      {children}
    </motion.div>
  );
}

/** Counts up to `value` when scrolled into view. Non-numeric values render as-is. */
export function NumberTicker({ value, decimals = 0, suffix = '', prefix = '' }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => `${prefix}${v.toFixed(decimals)}${suffix}`);
  const numeric = typeof value === 'number' && Number.isFinite(value);

  useEffect(() => {
    if (!numeric || !inView) return undefined;
    if (reduce) {
      mv.set(value);
      return undefined;
    }
    const controls = animate(mv, value, { duration: 1.6, ease });
    return () => controls.stop();
  }, [inView, value, numeric, reduce, mv]);

  // Always render the same element so the in-view observer is attached even before data arrives.
  return (
    <span ref={ref} className="tabular-nums">
      {numeric ? <motion.span>{text}</motion.span> : (value ?? '—')}
    </span>
  );
}

/** Lifts slightly and tilts toward the cursor. */
export function TiltCard({ children, className = '' }) {
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  return (
    <motion.div
      className={className}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 8);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8);
      }}
      onMouseLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/** Animated light travelling around a card's border. Parent must be `relative`. */
export const BorderBeam = ({ className = '' }) => <div aria-hidden className={`border-beam ${className}`} />;

/** Infinite horizontal scroll. */
export function Marquee({ children, className = '', duration = 40 }) {
  return (
    <div className={`group flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)] ${className}`}>
      {[0, 1].map((i) => (
        <div key={i} aria-hidden={i === 1} className="marquee-track flex shrink-0 gap-4 pr-4 group-hover:[animation-play-state:paused]" style={{ animationDuration: `${duration}s` }}>
          {children}
        </div>
      ))}
    </div>
  );
}

/** Soft moving color blobs + grid, for dark hero sections. */
export function AuroraBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="aurora-blob left-[-10%] top-[-20%] h-[38rem] w-[38rem] bg-brand-500/40" />
      <div className="aurora-blob right-[-15%] top-[10%] h-[32rem] w-[32rem] bg-cyan-400/25 [animation-delay:-6s]" />
      <div className="aurora-blob bottom-[-30%] left-[30%] h-[30rem] w-[30rem] bg-emerald-400/20 [animation-delay:-12s]" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.06)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
    </div>
  );
}

/** Nodes joined by a line with a glowing pulse travelling along it (complaint routing). */
export function RouteBeam({ steps }) {
  return (
    <div className="relative">
      <div className="absolute left-6 right-6 top-6 h-0.5 bg-white/10 sm:left-8 sm:right-8 sm:top-8">
        <div className="route-pulse absolute -top-[3px] h-2 w-24 rounded-full bg-gradient-to-r from-transparent via-brand-200 to-transparent shadow-[0_0_16px_4px_rgba(94,234,212,0.6)]" />
      </div>
      <Stagger className="relative grid gap-2" gap={0.18}>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map(({ icon: Icon, label, sub, accent }) => (
            <StaggerItem key={label} className="flex flex-col items-center text-center">
              <span
                className={`relative flex h-12 w-12 items-center justify-center rounded-2xl ring-1 backdrop-blur sm:h-16 sm:w-16 ${
                  accent ? 'bg-fuchsia-500/20 text-fuchsia-200 ring-fuchsia-300/40' : 'bg-white/10 text-brand-100 ring-white/20'
                }`}
              >
                <span className="absolute inset-0 animate-ping rounded-2xl bg-brand-300/10 [animation-duration:3s]" />
                <Icon className="h-5 w-5 sm:h-7 sm:w-7" />
              </span>
              <span className="mt-3 text-xs font-semibold text-white sm:text-sm">{label}</span>
              <span className="text-[11px] text-brand-100/70 sm:text-xs">{sub}</span>
            </StaggerItem>
          ))}
        </div>
      </Stagger>
    </div>
  );
}

export { motion };
