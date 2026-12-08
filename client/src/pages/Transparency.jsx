import { Link } from 'react-router-dom';
import { ClipboardList, CheckCircle2, Timer, Star, ArrowUpRight, AlertTriangle } from 'lucide-react';
import useFetch from '../hooks/useFetch';
import { useMeta } from '../context/MetaContext';
import { Page } from '../components/Layout';
import { Async, KpiCard, PageHeader, Stars, CategoryIcon } from '../components/ui';
import { CategoryBars, TrendArea, StatusDonut, DepartmentBars } from '../components/Charts';
import { HotspotMap } from '../components/Maps';
import { fmtHours, categoryLabel } from '../lib/format';
import { Reveal } from '../components/fx/motion';

export function SummaryKpis({ s }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <KpiCard icon={ClipboardList} label="Total complaints" value={s.total} />
      <KpiCard icon={AlertTriangle} tone="amber" label="Open" value={s.open} sub={`${s.overdue} past SLA`} />
      <KpiCard icon={CheckCircle2} tone="emerald" label="Resolved" value={s.resolved} sub={`${s.resolutionRate}% resolution rate`} />
      <KpiCard icon={Timer} tone="violet" label="Avg. resolution" value={fmtHours(s.avgResolutionHours)} sub="report → closure" />
      <KpiCard icon={ArrowUpRight} tone="rose" label="Escalated" value={s.escalated} />
      <KpiCard icon={Star} tone="amber" label="Avg. service rating" value={s.avgServiceRating ? `${s.avgServiceRating} / 5` : '—'} sub={`${s.totalRatings} ratings`} />
    </div>
  );
}

export function Panel({ title, subtitle, children, className = '' }) {
  return (
    <Reveal as="section" className={`card p-5 transition-shadow hover:shadow-lg ${className}`}>
      <h2 className="font-semibold">{title}</h2>
      {subtitle && <p className="text-xs text-ink-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </Reveal>
  );
}

function ServiceList({ items }) {
  if (!items?.length) return <p className="text-sm text-ink-500">No ratings yet.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((s) => (
        <li key={s._id} className="flex items-center gap-3 py-2.5">
          <CategoryIcon category={s.category} size="h-8 w-8" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{s.name}</p>
            <p className="text-xs text-ink-500">{s.location?.ward} · {s.ratingCount} ratings</p>
          </div>
          <Stars value={s.avgRating} size="h-3.5 w-3.5" />
          <span className="w-8 text-right text-sm font-semibold">{s.avgRating}</span>
        </li>
      ))}
    </ul>
  );
}

/** Full analytics block, reused by the admin overview. */
export function AnalyticsBoard({ data, mapCenter }) {
  return (
    <div className="space-y-6">
      <SummaryKpis s={data.summary} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Complaints by service" subtitle="Open vs resolved per category" className="lg:col-span-2">
          <CategoryBars data={data.byCategory} />
        </Panel>
        <Panel title="Status breakdown">
          <StatusDonut data={data.byStatus} />
        </Panel>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Hotspots" subtitle="Locations with repeated complaints (circle size = volume, red = mostly open)" className="lg:col-span-2">
          <HotspotMap center={mapCenter} hotspots={data.hotspots} />
        </Panel>
        <Panel title="Top hotspots">
          <ol className="space-y-2">
            {data.hotspots.slice(0, 7).map((h, i) => (
              <li key={h.ward} className="flex items-center gap-3 text-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold">{i + 1}</span>
                <span className="flex-1">
                  <span className="font-medium">{h.ward}</span>
                  <span className="block text-xs text-ink-500">mostly {categoryLabel(h.topCategory)}</span>
                </span>
                <span className="text-right">
                  <span className="font-semibold">{h.total}</span>
                  <span className="block text-xs text-amber-700">{h.open} open</span>
                </span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Reported vs resolved" subtitle="Last 30 days">
          <TrendArea data={data.trend} />
        </Panel>
        <Panel title="Resolution time by department" subtitle="Average hours from report to closure">
          <DepartmentBars data={data.byDepartment} />
        </Panel>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Best rated services">
          <ServiceList items={data.rankings.top} />
        </Panel>
        <Panel title="Services needing attention">
          <ServiceList items={data.rankings.bottom} />
        </Panel>
      </div>
    </div>
  );
}

export default function Transparency() {
  const { mapCenter } = useMeta();
  const { data, loading, error, reload } = useFetch('/analytics/overview');
  return (
    <Page>
      <PageHeader
        title="Service performance"
        subtitle="Live, public view of how civic services are performing: ratings, complaint counts, resolution time and hotspots."
        actions={
          <Link to="/services" className="btn-secondary">
            Browse & rate services
          </Link>
        }
      />
      <Async loading={loading} error={error} onRetry={reload}>
        {data && <AnalyticsBoard data={data} mapCenter={mapCenter} />}
      </Async>
    </Page>
  );
}
