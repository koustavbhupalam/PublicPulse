import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { MapPin, Plus, Search, Trash2 } from 'lucide-react';
import api, { errMsg } from '../api/client';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { Page } from '../components/Layout';
import { Async, CategoryIcon, EmptyState, Modal, PageHeader, Stars } from '../components/ui';
import { CATEGORY_META, timeAgo } from '../lib/format';

function ServiceDetail({ id, onClose, onRated }) {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(id ? `/services/${id}` : null);
  const mine = data?.ratings?.find((r) => r.user?._id === user?._id);
  const [score, setScore] = useState(0);
  const [review, setReview] = useState('');
  const [busy, setBusy] = useState(false);

  const rate = async () => {
    setBusy(true);
    try {
      await api.post('/ratings', { service: id, score, review });
      toast.success('Rating saved');
      setScore(0);
      setReview('');
      reload();
      onRated();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={Boolean(id)} onClose={onClose} title={data?.service?.name || 'Service'} wide>
      <Async loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-4xl font-extrabold">{data.service.avgRating || '—'}</p>
                <Stars value={data.service.avgRating} />
                <p className="text-xs text-ink-500">{data.service.ratingCount} ratings</p>
              </div>
              <div className="text-sm">
                <p>
                  <span className="font-semibold">{data.totalComplaints}</span> complaints reported, <span className="font-semibold text-amber-700">{data.openComplaints} open</span>
                </p>
                <p className="mt-1 flex items-center gap-1 text-ink-500">
                  <MapPin className="h-4 w-4" />
                  {data.service.location?.ward}, {data.service.location?.district}
                </p>
              </div>
            </div>

            {user?.role === 'citizen' && (
              <div className="rounded-xl bg-brand-50 p-4">
                <p className="font-semibold">{mine ? 'Update your rating' : 'Rate this service'}</p>
                <div className="mt-2">
                  <Stars value={score || mine?.score || 0} onChange={setScore} size="h-7 w-7" />
                </div>
                <textarea className="input mt-3" rows={2} placeholder="Write a short review (optional)" value={review} onChange={(e) => setReview(e.target.value)} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <button className="btn-primary" disabled={!score || busy} onClick={rate}>
                    Submit rating
                  </button>
                  <Link to="/report" className="btn-secondary">
                    Report an issue instead
                  </Link>
                </div>
              </div>
            )}
            {!user && (
              <p className="text-sm text-ink-500">
                <Link to="/login" className="font-semibold text-brand-700 hover:underline">
                  Log in
                </Link>{' '}
                to rate this service.
              </p>
            )}

            <div>
              <h3 className="mb-2 font-semibold">Recent reviews</h3>
              {data.ratings.length === 0 && <p className="text-sm text-ink-500">No reviews yet.</p>}
              <ul className="divide-y divide-slate-100">
                {data.ratings.map((r) => (
                  <li key={r._id} className="py-3">
                    <div className="flex items-center gap-2">
                      <Stars value={r.score} size="h-3.5 w-3.5" />
                      <span className="text-sm font-medium">{r.user?.name}</span>
                      <span className="text-xs text-ink-500">{timeAgo(r.updatedAt)}</span>
                    </div>
                    {r.review && <p className="mt-1 text-sm text-ink-700">{r.review}</p>}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Async>
    </Modal>
  );
}

function AddService({ open, onClose, onSaved }) {
  const meta = useMeta();
  const [form, setForm] = useState({ name: '', category: 'SCHOOLS', ward: '', address: '' });
  const save = async (e) => {
    e.preventDefault();
    const w = meta.wards.find((x) => x.name === form.ward);
    try {
      await api.post('/services', {
        name: form.name,
        category: form.category,
        location: { ward: form.ward, address: form.address, district: meta.district, state: meta.state, lat: w?.lat, lng: w?.lng },
      });
      toast.success('Service added');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add a public service">
      <form onSubmit={save} className="space-y-4">
        <div>
          <label className="label">Name</label>
          <input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Category</label>
            <select className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {Object.entries(CATEGORY_META).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Ward</label>
            <select className="input" required value={form.ward} onChange={(e) => setForm({ ...form, ward: e.target.value })}>
              <option value="">Select…</option>
              {meta.wards.map((w) => (
                <option key={w.name}>{w.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label">Address</label>
          <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </div>
        <button className="btn-primary w-full">Save</button>
      </form>
    </Modal>
  );
}

export default function Services() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ category: '', q: '', sort: 'rating' });
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(null);
  const [adding, setAdding] = useState(false);
  const { data, loading, error, reload } = useFetch('/services', filters);

  const remove = async (s) => {
    if (!window.confirm(`Delete "${s.name}" and its ratings?`)) return;
    try {
      await api.delete(`/services/${s._id}`);
      toast.success('Deleted');
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <Page>
      <PageHeader
        title="Public services"
        subtitle="Rate schools, hospitals, roads and other services (1–5 stars with a review)."
        actions={
          user?.role === 'admin' && (
            <button className="btn-primary" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" /> Add service
            </button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <button className={`rounded-full px-3 py-1.5 text-sm font-medium ${!filters.category ? 'bg-brand-700 text-white' : 'bg-white ring-1 ring-slate-200'}`} onClick={() => setFilters({ ...filters, category: '' })}>
          All
        </button>
        {Object.entries(CATEGORY_META).map(([k, v]) => (
          <button key={k} className={`rounded-full px-3 py-1.5 text-sm font-medium ${filters.category === k ? 'bg-brand-700 text-white' : 'bg-white ring-1 ring-slate-200'}`} onClick={() => setFilters({ ...filters, category: k })}>
            {v.label}
          </button>
        ))}
      </div>
      <div className="mb-6 flex flex-col gap-2 sm:flex-row">
        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters({ ...filters, q });
          }}
        >
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
          <input className="input pl-9" placeholder="Search by name…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select className="input sm:w-56" value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })}>
          <option value="rating">Highest rated</option>
          <option value="low">Lowest rated</option>
          <option value="name">Name A–Z</option>
        </select>
      </div>
      <Async loading={loading} error={error} onRetry={reload}>
        {data?.items?.length === 0 ? (
          <EmptyState title="No services found" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data?.items?.map((s) => (
              <div key={s._id} className="card flex flex-col p-5 transition hover:border-brand-200 hover:shadow-md">
                <button className="flex flex-1 gap-4 text-left" onClick={() => setSelected(s._id)}>
                  <CategoryIcon category={s.category} />
                  <div className="min-w-0">
                    <p className="font-semibold leading-snug">{s.name}</p>
                    <p className="text-xs text-ink-500">
                      {CATEGORY_META[s.category]?.label} · {s.location?.ward}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <Stars value={s.avgRating} size="h-4 w-4" />
                      <span className="text-sm font-semibold">{s.avgRating || '—'}</span>
                      <span className="text-xs text-ink-500">({s.ratingCount})</span>
                    </div>
                  </div>
                </button>
                {user?.role === 'admin' && (
                  <button className="btn-ghost mt-3 self-end px-2 py-1 text-xs text-rose-600" onClick={() => remove(s)}>
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Async>
      <ServiceDetail id={selected} onClose={() => setSelected(null)} onRated={reload} />
      <AddService open={adding} onClose={() => setAdding(false)} onSaved={reload} />
    </Page>
  );
}
