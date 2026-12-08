import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Search, ChevronLeft, ChevronRight, ImageIcon } from 'lucide-react';
import useFetch from '../hooks/useFetch';
import { useMeta } from '../context/MetaContext';
import { CATEGORY_META, STATUS_META, timeAgo } from '../lib/format';
import { Async, CategoryIcon, EmptyState, EscalationBadge, SeverityBadge, SlaBadge, StatusBadge } from './ui';

export function ComplaintRow({ c, showPeople }) {
  return (
    <Link to={`/complaints/${c._id}`} className="card flex gap-4 p-4 transition hover:border-brand-200 hover:shadow-md">
      <CategoryIcon category={c.category} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-ink-500">{c.code}</span>
          <StatusBadge status={c.status} />
          <SeverityBadge severity={c.severity} />
          <EscalationBadge level={c.escalationLevel} />
          <SlaBadge complaint={c} />
        </div>
        <p className="mt-1 truncate font-semibold">{c.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
          <span>{CATEGORY_META[c.category]?.label}{c.subType ? ` · ${c.subType}` : ''}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {c.location?.ward || c.location?.address}
          </span>
          {c.photos?.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <ImageIcon className="h-3.5 w-3.5" />
              {c.photos.length}
            </span>
          )}
          {showPeople && c.assignedTo && <span>→ {c.assignedTo.designation}: {c.assignedTo.name}</span>}
          <span>{timeAgo(c.createdAt)}</span>
        </div>
      </div>
    </Link>
  );
}

/** Filterable, paginated list. The API scopes results by role (own / assigned / all). */
export default function ComplaintList({ showPeople = false, initialStatus = '' }) {
  const meta = useMeta();
  const [filters, setFilters] = useState({ status: initialStatus, category: '', severity: '', ward: '', q: '', overdue: '', page: 1 });
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useFetch('/complaints', filters);
  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value, page: 1 }));

  return (
    <div className="space-y-4">
      <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <form
          className="relative lg:col-span-2"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters((f) => ({ ...f, q, page: 1 }));
          }}
        >
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
          <input className="input pl-9" placeholder="Search code, title, address…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select className="input" value={filters.status} onChange={set('status')}>
          <option value="">All statuses</option>
          <option value="OPEN">Open (any)</option>
          {Object.entries(STATUS_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select className="input" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {Object.entries(CATEGORY_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <select className="input" value={filters.ward} onChange={set('ward')}>
          <option value="">All wards</option>
          {meta.wards.map((w) => (
            <option key={w.name}>{w.name}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <select className="input" value={filters.severity} onChange={set('severity')}>
            <option value="">Any severity</option>
            {meta.severities.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s}
              </option>
            ))}
          </select>
          <label className="flex shrink-0 items-center gap-1.5 text-sm text-ink-700">
            <input
              type="checkbox"
              checked={filters.overdue === '1'}
              onChange={(e) => setFilters((f) => ({ ...f, overdue: e.target.checked ? '1' : '', page: 1 }))}
            />
            Overdue
          </label>
        </div>
      </div>

      <Async loading={loading} error={error} onRetry={reload}>
        {data?.items?.length === 0 ? (
          <EmptyState title="No complaints match">Try clearing the filters.</EmptyState>
        ) : (
          <>
            <p className="text-sm text-ink-500">{data?.total} complaint{data?.total === 1 ? '' : 's'}</p>
            <div className="space-y-3">
              {data?.items?.map((c) => (
                <ComplaintRow key={c._id} c={c} showPeople={showPeople} />
              ))}
            </div>
            {data?.pages > 1 && (
              <div className="flex items-center justify-center gap-3">
                <button className="btn-secondary" disabled={filters.page <= 1} onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}>
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <span className="text-sm text-ink-500">
                  Page {filters.page} of {data.pages}
                </span>
                <button className="btn-secondary" disabled={filters.page >= data.pages} onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}>
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </>
        )}
      </Async>
    </div>
  );
}
