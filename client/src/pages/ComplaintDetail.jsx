import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, MapPin, Building2, UserRound, ArrowUpRight, Clock } from 'lucide-react';
import api, { errMsg } from '../api/client';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { Page } from '../components/Layout';
import { Async, CategoryIcon, EscalationBadge, SeverityBadge, SlaBadge, StatusBadge, Stars } from '../components/ui';
import StatusTimeline, { LifecycleSteps } from '../components/StatusTimeline';
import { PointMap } from '../components/Maps';
import { CATEGORY_META, fmtDate, isOpen, STATUS_META } from '../lib/format';

const NEXT = { ASSIGNED: ['IN_PROGRESS', 'REJECTED'], IN_PROGRESS: ['RESOLVED', 'REJECTED'], IN_REVIEW: ['REJECTED'] };

function AuthorityActions({ c, onDone }) {
  const { user } = useAuth();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const options = user.role === 'admin' ? ['IN_PROGRESS', 'RESOLVED', 'REJECTED'] : NEXT[c.status] || [];
  if (!isOpen(c.status) || !options.length) return null;

  const move = async (status) => {
    if (status === 'REJECTED' && !note.trim()) return toast.error('Add a reason before rejecting.');
    setBusy(true);
    try {
      await api.patch(`/complaints/${c._id}/status`, { status, note });
      toast.success(`Marked ${STATUS_META[status].label.toLowerCase()}`);
      setNote('');
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card p-5">
      <h2 className="font-semibold">Update status</h2>
      <textarea className="input mt-3" rows={3} placeholder="Note for the citizen (what was done, next steps)…" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((s) => (
          <button key={s} disabled={busy} onClick={() => move(s)} className={s === 'REJECTED' ? 'btn-danger' : s === 'RESOLVED' ? 'btn bg-emerald-600 text-white hover:bg-emerald-700' : 'btn-primary'}>
            {s === 'IN_PROGRESS' ? 'Start work' : s === 'RESOLVED' ? 'Mark resolved' : 'Reject'}
          </button>
        ))}
      </div>
    </div>
  );
}

function AdminActions({ c, onDone }) {
  const { data } = useFetch('/users', { role: 'authority' });
  const [officer, setOfficer] = useState('');
  const [busy, setBusy] = useState(false);
  if (!isOpen(c.status)) return null;
  const run = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      toast.success(msg);
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card space-y-3 p-5">
      <h2 className="font-semibold">Admin actions</h2>
      <div className="flex gap-2">
        <select className="input" value={officer} onChange={(e) => setOfficer(e.target.value)}>
          <option value="">Reassign to officer…</option>
          {data?.items?.map((u) => (
            <option key={u._id} value={u._id}>
              {u.name} · {u.designation} ({u.openLoad} open)
            </option>
          ))}
        </select>
        <button className="btn-secondary" disabled={!officer || busy} onClick={() => run(() => api.patch(`/complaints/${c._id}/assign`, { officerId: officer }), 'Reassigned')}>
          Assign
        </button>
      </div>
      <button className="btn btn-secondary w-full border-fuchsia-300 text-fuchsia-700" disabled={busy} onClick={() => run(() => api.post(`/complaints/${c._id}/escalate`), 'Escalated')}>
        <ArrowUpRight className="h-4 w-4" /> Escalate now
      </button>
    </div>
  );
}

function FeedbackBox({ c, onDone }) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  if (c.citizenFeedback?.score) {
    return (
      <div className="card p-5">
        <h2 className="font-semibold">Your feedback</h2>
        <Stars value={c.citizenFeedback.score} />
        {c.citizenFeedback.comment && <p className="mt-1 text-sm text-ink-700">{c.citizenFeedback.comment}</p>}
      </div>
    );
  }
  if (c.status !== 'RESOLVED') return null;
  const send = async () => {
    try {
      await api.post(`/complaints/${c._id}/feedback`, { score, comment });
      toast.success('Thanks for your feedback');
      onDone();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return (
    <div className="card border-emerald-200 bg-emerald-50/50 p-5">
      <h2 className="font-semibold">How was this resolved?</h2>
      <div className="mt-2">
        <Stars value={score} onChange={setScore} size="h-7 w-7" />
      </div>
      <textarea className="input mt-3" rows={2} placeholder="Optional comment" value={comment} onChange={(e) => setComment(e.target.value)} />
      <button className="btn-primary mt-3" disabled={!score} onClick={send}>
        Submit feedback
      </button>
    </div>
  );
}

export default function ComplaintDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(`/complaints/${id}`);
  const c = data?.complaint;

  return (
    <Page>
      <Link to="/complaints" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-500 hover:text-ink-900">
        <ArrowLeft className="h-4 w-4" /> Back to complaints
      </Link>
      <Async loading={loading} error={error} onRetry={reload}>
        {c && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div className="card p-6">
                <div className="flex gap-4">
                  <CategoryIcon category={c.category} size="h-12 w-12" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm text-ink-500">{c.code}</span>
                      <StatusBadge status={c.status} />
                      <SeverityBadge severity={c.severity} />
                      <EscalationBadge level={c.escalationLevel} />
                      <SlaBadge complaint={c} />
                    </div>
                    <h1 className="mt-1 text-xl font-bold">{c.title}</h1>
                    <p className="text-sm text-ink-500">
                      {CATEGORY_META[c.category]?.label}
                      {c.subType ? ` · ${c.subType}` : ''}
                      {c.service ? ` · ${c.service.name}` : ''}
                    </p>
                  </div>
                </div>
                <div className="mt-6">
                  {c.status === 'REJECTED' ? (
                    <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">This complaint was rejected. See the timeline for the reason.</p>
                  ) : (
                    <LifecycleSteps status={c.status} />
                  )}
                </div>
                <p className="mt-6 whitespace-pre-line text-sm leading-relaxed text-ink-700">{c.description}</p>
                {c.photos?.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {c.photos.map((p) => (
                      <a key={p} href={p} target="_blank" rel="noreferrer">
                        <img src={p} alt="Evidence" className="h-36 w-full rounded-lg object-cover ring-1 ring-slate-200" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
              <div className="card p-6">
                <h2 className="mb-5 font-semibold">Timeline</h2>
                <StatusTimeline updates={data.updates} />
              </div>
            </div>

            <div className="space-y-6">
              {user.role !== 'citizen' && <AuthorityActions c={c} onDone={reload} />}
              {user.role === 'admin' && <AdminActions c={c} onDone={reload} />}
              {user.role === 'citizen' && <FeedbackBox c={c} onDone={reload} />}
              {user.role !== 'citizen' && c.citizenFeedback?.score && (
                <div className="card p-5">
                  <h2 className="font-semibold">Citizen feedback</h2>
                  <Stars value={c.citizenFeedback.score} />
                  <p className="mt-1 text-sm text-ink-700">{c.citizenFeedback.comment}</p>
                </div>
              )}

              <div className="card space-y-4 p-5 text-sm">
                <h2 className="font-semibold">Routing</h2>
                <div className="flex gap-3">
                  <Building2 className="h-4 w-4 shrink-0 text-ink-500" />
                  <div>
                    <p className="text-ink-500">Department</p>
                    <p className="font-medium">{c.department || 'Pending'}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <UserRound className="h-4 w-4 shrink-0 text-ink-500" />
                  <div>
                    <p className="text-ink-500">Primary authority</p>
                    <p className="font-medium">{c.assignedTo ? `${c.assignedTo.name} · ${c.assignedTo.designation}` : c.primaryRole || 'Awaiting assignment'}</p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-ink-500" />
                  <div>
                    <p className="text-ink-500">Escalation authority</p>
                    <p className="font-medium">{c.escalatedTo ? `${c.escalatedTo.name} · ${c.escalatedTo.designation}` : c.escalationRole || '—'}</p>
                    {c.escalationLevel > 0 && <p className="text-xs text-fuchsia-700">Escalated (level {c.escalationLevel}) {fmtDate(c.escalatedAt)}</p>}
                  </div>
                </div>
                <div className="flex gap-3">
                  <Clock className="h-4 w-4 shrink-0 text-ink-500" />
                  <div>
                    <p className="text-ink-500">Reported · SLA due</p>
                    <p className="font-medium">
                      {fmtDate(c.createdAt)} · {c.resolvedAt ? `resolved ${fmtDate(c.resolvedAt)}` : fmtDate(c.slaDueAt)}
                    </p>
                  </div>
                </div>
                {user.role !== 'citizen' && c.citizen && (
                  <div className="flex gap-3">
                    <UserRound className="h-4 w-4 shrink-0 text-ink-500" />
                    <div>
                      <p className="text-ink-500">Reported by</p>
                      <p className="font-medium">{c.citizen.name}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="card p-5 text-sm">
                <h2 className="mb-2 flex items-center gap-1.5 font-semibold">
                  <MapPin className="h-4 w-4" /> Location
                </h2>
                <p className="mb-3 text-ink-700">{[c.location?.address, c.location?.ward, c.location?.district].filter(Boolean).join(', ')}</p>
                <PointMap point={c.location} />
              </div>
            </div>
          </div>
        )}
      </Async>
    </Page>
  );
}
