import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useState } from 'react';
import { PlusCircle, ClipboardList, CheckCircle2, AlertTriangle, ArrowUpRight, Timer, Zap } from 'lucide-react';
import api, { errMsg } from '../api/client';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import { Page } from '../components/Layout';
import { Async, EmptyState, KpiCard, PageHeader } from '../components/ui';
import { ComplaintRow } from '../components/ComplaintList';
import { AnalyticsBoard } from './Transparency';
import { fmtHours } from '../lib/format';

function MyStats({ s }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard icon={ClipboardList} label="Total" value={s.total} />
      <KpiCard icon={AlertTriangle} tone="amber" label="Open" value={s.open} sub={s.overdue ? `${s.overdue} past SLA` : 'none overdue'} />
      <KpiCard icon={CheckCircle2} tone="emerald" label="Resolved" value={s.resolved} />
      <KpiCard icon={Timer} tone="violet" label="Avg. resolution" value={fmtHours(s.avgResolutionHours)} />
    </div>
  );
}

function RecentList({ params, empty }) {
  const { data, loading, error, reload } = useFetch('/complaints', { limit: 6, ...params });
  return (
    <Async loading={loading} error={error} onRetry={reload}>
      {data?.items?.length ? (
        <div className="space-y-3">
          {data.items.map((c) => (
            <ComplaintRow key={c._id} c={c} />
          ))}
        </div>
      ) : (
        empty
      )}
    </Async>
  );
}

function CitizenDashboard({ user }) {
  const { data, loading, error, reload } = useFetch('/analytics/mine');
  return (
    <Page>
      <PageHeader
        title={`Hello, ${user.name.split(' ')[0]}`}
        subtitle="Track your reports and help improve public services."
        actions={
          <Link to="/report" className="btn-primary">
            <PlusCircle className="h-4 w-4" /> Report an issue
          </Link>
        }
      />
      <Async loading={loading} error={error} onRetry={reload}>
        {data && <MyStats s={data.summary} />}
      </Async>
      <h2 className="mb-3 mt-8 font-semibold">Recent complaints</h2>
      <RecentList
        empty={
          <EmptyState title="You have not reported anything yet">
            <Link to="/report" className="font-semibold text-brand-700 hover:underline">
              Report your first issue
            </Link>
          </EmptyState>
        }
      />
    </Page>
  );
}

function AuthorityDashboard({ user }) {
  const { data, loading, error, reload } = useFetch('/analytics/mine');
  return (
    <Page>
      <PageHeader
        title={user.designation}
        subtitle={`${user.name} · ${user.department} · ${user.jurisdiction?.ward || user.jurisdiction?.district || ''}`}
        actions={
          <Link to="/complaints" className="btn-primary">
            Open inbox
          </Link>
        }
      />
      <Async loading={loading} error={error} onRetry={reload}>
        {data && <MyStats s={data.summary} />}
      </Async>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 font-semibold text-rose-700">Past SLA: act first</h2>
          <RecentList params={{ overdue: '1' }} empty={<EmptyState title="Nothing overdue">Great work.</EmptyState>} />
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Open complaints</h2>
          <RecentList params={{ status: 'OPEN' }} empty={<EmptyState title="Inbox zero" />} />
        </div>
      </div>
    </Page>
  );
}

function AdminDashboard() {
  const { mapCenter } = useMeta();
  const { data, loading, error, reload } = useFetch('/analytics/overview');
  const [busy, setBusy] = useState(false);
  const runEscalation = async () => {
    setBusy(true);
    try {
      const { data: r } = await api.post('/analytics/run-escalation');
      toast.success(r.count ? `Escalated ${r.count}: ${r.escalated.join(', ')}` : 'No complaints past SLA right now');
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Page>
      <PageHeader
        title="Admin overview"
        subtitle="System-wide performance across all departments and wards."
        actions={
          <>
            <Link to="/complaints" className="btn-secondary">
              <ArrowUpRight className="h-4 w-4" /> All complaints
            </Link>
            <button className="btn-primary" onClick={runEscalation} disabled={busy}>
              <Zap className="h-4 w-4" /> {busy ? 'Running…' : 'Run SLA escalation'}
            </button>
          </>
        }
      />
      <Async loading={loading} error={error} onRetry={reload}>
        {data && <AnalyticsBoard data={data} mapCenter={mapCenter} />}
      </Async>
    </Page>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  if (user.role === 'admin') return <AdminDashboard />;
  if (user.role === 'authority') return <AuthorityDashboard user={user} />;
  return <CitizenDashboard user={user} />;
}
