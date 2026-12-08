import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Route,
  BellRing,
  BarChart3,
  ShieldCheck,
  Users,
  Building2,
  Star,
  Construction,
  UserRound,
  ArrowUpRight,
  MapPin,
  Gauge,
  Check,
  Sparkles,
} from 'lucide-react';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { CATEGORY_META, LIFECYCLE, STATUS_META, categoryLabel } from '../lib/format';
import { CategoryIcon } from '../components/ui';
import Globe from '../components/fx/Globe';
import { AuroraBackground, BorderBeam, Marquee, NumberTicker, Reveal, RouteBeam, Stagger, StaggerItem, TiltCard, motion } from '../components/fx/motion';

const FLOW = ['Report', 'Rate', 'Track', 'Escalate', 'Resolve'];

function HeroStat({ label, value, decimals, suffix, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/15 backdrop-blur-md"
    >
      <p className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
        <NumberTicker value={value} decimals={decimals} suffix={suffix} />
      </p>
      <p className="text-xs text-brand-100/80">{label}</p>
    </motion.div>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const { data } = useFetch('/analytics/overview');
  const s = data?.summary;
  const cta = user ? (user.role === 'citizen' ? '/report' : '/dashboard') : '/register';

  return (
    <div className="overflow-x-hidden">
      {/* ---------- Hero ---------- */}
      <section className="relative isolate overflow-hidden bg-[#04201e] text-white">
        <AuroraBackground />
        <div className="relative mx-auto grid max-w-7xl items-center gap-6 px-4 pb-10 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-16 lg:pt-20">
          <div>
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/20 backdrop-blur"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Live civic data · {s?.open ?? '…'} open issues being tracked
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl"
            >
              Feel the <span className="text-shimmer">pulse</span> of every public service.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.25 }}
              className="mt-5 max-w-xl text-lg text-brand-100/90"
            >
              Report an issue in a minute. Public Pulse routes it to the right officer, tracks it against a deadline and escalates it if nobody acts.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.4 }} className="mt-8 flex flex-wrap gap-3">
              <Link to={cta} className="btn btn-shimmer px-6 py-3 text-brand-900 shadow-[0_0_40px_-8px_rgba(94,234,212,0.7)] hover:scale-[1.03]">
                {user && user.role !== 'citizen' ? 'Open dashboard' : 'Report an issue'} <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/transparency" className="btn px-6 py-3 text-white ring-1 ring-white/30 backdrop-blur hover:bg-white/10">
                <BarChart3 className="h-4 w-4" /> Live performance
              </Link>
            </motion.div>
            <ol className="mt-10 flex flex-wrap items-center gap-2 text-sm font-semibold">
              {FLOW.map((f, i) => (
                <motion.li
                  key={f}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 + i * 0.12 }}
                  className="flex items-center gap-2"
                >
                  <span className="rounded-lg bg-white/[0.07] px-3 py-1.5 ring-1 ring-white/15">{f}</span>
                  {i < FLOW.length - 1 && <ArrowRight className="h-4 w-4 text-brand-300" />}
                </motion.li>
              ))}
            </ol>
          </div>

          <div className="relative mx-auto w-full max-w-[560px]">
            <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}>
              <Globe wards={data?.hotspots || []} />
            </motion.div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 grid grid-cols-2 gap-3 sm:-bottom-2 sm:grid-cols-4">
              <HeroStat label="Complaints" value={s?.total} delay={0.6} />
              <HeroStat label="Resolved" value={s?.resolutionRate} suffix="%" delay={0.75} />
              <HeroStat label="Avg. days" value={s?.avgResolutionHours != null ? s.avgResolutionHours / 24 : undefined} decimals={1} delay={0.9} />
              <HeroStat label="Avg. rating" value={s?.avgServiceRating} decimals={1} suffix="★" delay={1.05} />
            </div>
          </div>
        </div>

        {/* Live hotspot ticker */}
        <div className="relative border-t border-white/10 bg-black/20 py-4 backdrop-blur">
          <Marquee duration={45}>
            {(data?.hotspots || []).map((h) => (
              <span key={h.ward} className="flex shrink-0 items-center gap-2 rounded-full bg-white/[0.06] px-4 py-1.5 text-sm ring-1 ring-white/10">
                <MapPin className="h-4 w-4 text-brand-300" />
                <span className="font-semibold">{h.ward}</span>
                <span className="text-brand-100/70">
                  {h.total} reports · {h.open} open · mostly {categoryLabel(h.topCategory)}
                </span>
              </span>
            ))}
          </Marquee>
        </div>
      </section>

      {/* ---------- Three sides ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <Reveal className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-700">One platform</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Three sides, one shared source of truth</h2>
          <p className="mx-auto mt-3 max-w-2xl text-ink-500">Citizen experiences become structured, trackable service data.</p>
        </Reveal>
        <Stagger className="mt-12 grid gap-6 md:grid-cols-3" gap={0.15}>
          {[
            [Users, 'Citizen', 'Reports, rates and tracks issues with photo evidence and a map pin.', ['Report / rate', 'Upload photo', 'Track complaint']],
            [Building2, 'Authority', 'Receives routed complaints, updates status and resolves them within the deadline.', ['Receive complaints', 'Update status', 'Resolve issues']],
            [ShieldCheck, 'Admin', 'Manages users, routing rules and services, and monitors performance.', ['Manage system', 'Manage users', 'Manage routing']],
          ].map(([Icon, title, text, bullets], i) => (
            <StaggerItem key={title}>
              <TiltCard className="card relative h-full overflow-hidden p-7">
                {i === 1 && <BorderBeam />}
                <span className="inline-flex rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 p-3 text-white shadow-lg shadow-brand-500/30">
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-sm text-ink-500">{text}</p>
                <ul className="mt-5 space-y-2 text-sm">
                  {bullets.map((b) => (
                    <li key={b} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-brand-600" /> {b}
                    </li>
                  ))}
                </ul>
              </TiltCard>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ---------- Engine ---------- */}
      <section className="relative isolate overflow-hidden bg-[#04201e] py-20 text-white">
        <AuroraBackground />
        <div className="relative mx-auto max-w-7xl px-4">
          <Reveal className="text-center">
            <p className="inline-flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-brand-300">
              <Sparkles className="h-4 w-4" /> The Public Pulse Engine
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">From complaint to the responsible authority in milliseconds</h2>
          </Reveal>
          <div className="relative mx-auto mt-14 max-w-4xl overflow-hidden rounded-3xl bg-white/[0.04] p-6 ring-1 ring-white/10 backdrop-blur sm:p-10">
            <BorderBeam />
            <RouteBeam
              steps={[
                { icon: Construction, label: 'Pothole', sub: 'reported' },
                { icon: Building2, label: 'Roads Dept.', sub: 'department' },
                { icon: UserRound, label: 'Roads Officer', sub: 'by ward' },
                { icon: ArrowUpRight, label: 'SDM / DM', sub: 'if SLA missed', accent: true },
              ]}
            />
          </div>
          <Stagger className="mt-10 grid gap-5 md:grid-cols-3" gap={0.12}>
            {[
              [MapPin, 'Location', 'Determines jurisdiction and the local authority. A ward officer beats a district officer.'],
              [Building2, 'Department', 'Maps the issue to the right service department using configurable rules.'],
              [Gauge, 'Severity', 'Sets the deadline. Critical issues reach the escalation authority immediately.'],
            ].map(([Icon, t, d]) => (
              <StaggerItem key={t}>
                <div className="h-full rounded-2xl bg-white/[0.05] p-6 ring-1 ring-white/10 transition hover:bg-white/[0.08]">
                  <Icon className="h-6 w-6 text-brand-300" />
                  <p className="mt-3 text-lg font-semibold">{t}</p>
                  <p className="mt-1 text-sm text-brand-100/75">{d}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* ---------- Lifecycle ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <Reveal className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-700">Complaint lifecycle</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Know exactly what happens after you report</h2>
        </Reveal>
        <div className="relative mx-auto mt-14 max-w-5xl">
          <motion.div
            className="absolute left-[10%] right-[10%] top-7 h-1 origin-left rounded-full bg-gradient-to-r from-brand-400 via-brand-600 to-emerald-500"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1] }}
          />
          <div className="absolute left-[10%] right-[10%] top-7 -z-10 h-1 rounded-full bg-slate-200" />
          <Stagger className="relative grid grid-cols-5 gap-2" gap={0.25}>
            {LIFECYCLE.map((st, i) => (
              <StaggerItem key={st} className="flex flex-col items-center text-center">
                <span className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg ${i === 4 ? 'bg-emerald-500 shadow-emerald-500/40' : 'bg-brand-600 shadow-brand-600/30'}`}>
                  {i === 4 ? <Check className="h-6 w-6" /> : <span className="font-bold">{i + 1}</span>}
                </span>
                <span className="mt-3 text-sm font-semibold">{STATUS_META[st].label}</span>
                <span className="mt-0.5 hidden text-xs text-ink-500 sm:block">
                  {['Citizen gets confirmation', 'Engine classifies', 'Officer notified', 'Officer acts', 'Citizen rates it'][i]}
                </span>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
        <Stagger className="mx-auto mt-16 grid max-w-5xl grid-cols-2 gap-4 lg:grid-cols-4" gap={0.1}>
          {[
            [Camera, 'Photo evidence'],
            [Route, 'Auto routing'],
            [BellRing, 'Live notifications'],
            [BarChart3, 'Public analytics'],
          ].map(([Icon, t]) => (
            <StaggerItem key={t}>
              <div className="flex items-center gap-3 rounded-xl bg-white p-4 text-sm font-medium ring-1 ring-slate-200 transition hover:-translate-y-1 hover:shadow-lg">
                <span className="rounded-lg bg-brand-50 p-2 text-brand-700">
                  <Icon className="h-4 w-4" />
                </span>
                {t}
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* ---------- Services ---------- */}
      <section className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-4">
          <Reveal className="text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-700">Services covered</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Every essential public service, in one place</h2>
          </Reveal>
          <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5" gap={0.05}>
            {Object.entries(CATEGORY_META).map(([key, m]) => {
              const stats = data?.byCategory?.find((c) => c.category === key);
              return (
                <StaggerItem key={key}>
                  <TiltCard className="card group h-full p-5 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-500/10">
                    <div className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <CategoryIcon category={key} />
                    </div>
                    <p className="mt-3 font-semibold">{m.label}</p>
                    <p className="mt-1 text-xs text-ink-500">{m.hint}</p>
                    {stats && (
                      <p className="mt-3 flex items-center gap-3 text-xs text-ink-700">
                        <span>
                          <NumberTicker value={stats.total} /> reports
                        </span>
                        {stats.avgRating && (
                          <span className="inline-flex items-center gap-0.5">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                            {stats.avgRating}
                          </span>
                        )}
                      </p>
                    )}
                  </TiltCard>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="mx-auto max-w-7xl px-4 py-20">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-700 to-teal-500 p-10 text-center text-white sm:p-16">
            <BorderBeam />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.18),transparent_45%)]" />
            <h2 className="relative text-3xl font-bold tracking-tight sm:text-4xl">Seen a broken streetlight today?</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-brand-50/90">It takes a minute to report, and you will see every step until it is fixed.</p>
            <Link to={cta} className="btn btn-shimmer relative mt-8 px-7 py-3 text-brand-900 hover:scale-[1.03]">
              Report an issue <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
