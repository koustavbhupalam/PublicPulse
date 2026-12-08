import { useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowRight, Pencil, Plus, Route, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useMeta } from '../../context/MetaContext';
import { Page } from '../../components/Layout';
import { Async, Badge, CategoryIcon, Modal, PageHeader } from '../../components/ui';
import { categoryLabel } from '../../lib/format';

const EMPTY = {
  category: 'ROADS',
  subType: '',
  department: '',
  primaryRole: '',
  escalationRole: '',
  jurisdiction: { state: 'Uttar Pradesh', district: 'Lucknow', ward: '' },
  slaHours: { low: 168, medium: 72, high: 48, critical: 24 },
  active: true,
};

function RuleForm({ rule, onClose, onSaved }) {
  const meta = useMeta();
  const [form, setForm] = useState(rule?._id ? rule : EMPTY);
  const cat = meta.categories.find((c) => c.key === form.category);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async (e) => {
    e.preventDefault();
    try {
      if (form._id) await api.patch(`/routing-rules/${form._id}`, form);
      else await api.post('/routing-rules', form);
      toast.success('Rule saved');
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Category</label>
          <select className="input" value={form.category} onChange={(e) => set('category', e.target.value)}>
            {meta.categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Sub-type (blank = any)</label>
          <select className="input" value={form.subType} onChange={(e) => set('subType', e.target.value)}>
            <option value="">Any</option>
            {cat?.subTypes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Department</label>
          <input className="input" required value={form.department} onChange={(e) => set('department', e.target.value)} />
        </div>
        <div>
          <label className="label">Ward (blank = whole district)</label>
          <select className="input" value={form.jurisdiction?.ward || ''} onChange={(e) => set('jurisdiction', { ...form.jurisdiction, ward: e.target.value })}>
            <option value="">Whole district</option>
            {meta.wards.map((w) => (
              <option key={w.name}>{w.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Primary authority (designation)</label>
          <input className="input" required placeholder="e.g. Roads Officer" value={form.primaryRole} onChange={(e) => set('primaryRole', e.target.value)} />
        </div>
        <div>
          <label className="label">Escalation authority</label>
          <input className="input" required placeholder="e.g. SDM / DM" value={form.escalationRole} onChange={(e) => set('escalationRole', e.target.value)} />
        </div>
      </div>
      <div>
        <span className="label">SLA hours by severity</span>
        <div className="grid grid-cols-4 gap-2">
          {['low', 'medium', 'high', 'critical'].map((s) => (
            <label key={s} className="text-xs capitalize text-ink-500">
              {s}
              <input type="number" min={1} className="input mt-1" value={form.slaHours?.[s] ?? ''} onChange={(e) => set('slaHours', { ...form.slaHours, [s]: Number(e.target.value) })} />
            </label>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} /> Active
      </label>
      <button className="btn-primary w-full">Save rule</button>
    </form>
  );
}

function RoutePreview() {
  const meta = useMeta();
  const [input, setInput] = useState({ category: 'ROADS', subType: 'Pothole', severity: 'medium', ward: 'Alambagh' });
  const [result, setResult] = useState(null);
  const cat = meta.categories.find((c) => c.key === input.category);
  const run = async () => {
    try {
      const { data } = await api.post('/routing-rules/preview', { ...input, location: { ward: input.ward } });
      setResult(data);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return (
    <div className="card p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <Route className="h-4 w-4 text-brand-700" /> Test a route
      </h2>
      <p className="text-xs text-ink-500">See where a complaint would go without creating it.</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-4">
        <select className="input" value={input.category} onChange={(e) => setInput({ ...input, category: e.target.value, subType: '' })}>
          {meta.categories.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
        <select className="input" value={input.subType} onChange={(e) => setInput({ ...input, subType: e.target.value })}>
          <option value="">Any type</option>
          {cat?.subTypes.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select className="input" value={input.ward} onChange={(e) => setInput({ ...input, ward: e.target.value })}>
          {meta.wards.map((w) => (
            <option key={w.name}>{w.name}</option>
          ))}
        </select>
        <select className="input capitalize" value={input.severity} onChange={(e) => setInput({ ...input, severity: e.target.value })}>
          {meta.severities.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <button className="btn-primary mt-3" onClick={run}>
        Preview route
      </button>
      {result && (
        <div className="mt-4 rounded-xl bg-surface p-4">
          {!result.rule ? (
            <p className="text-sm text-rose-700">No rule matches: the complaint would wait in the admin queue.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              {[
                categoryLabel(input.category) + (input.subType ? ` · ${input.subType}` : ''),
                `${result.rule.department} Dept.`,
                result.officer ? `${result.officer.name} (${result.officer.designation})` : `${result.rule.primaryRole} (none found!)`,
                result.escalationOfficer ? `${result.escalationOfficer.name} (${result.escalationOfficer.designation})` : result.rule.escalationRole,
              ].map((x, i, a) => (
                <span key={i} className="flex items-center gap-2">
                  <span className={`rounded-lg px-3 py-1.5 ${i === 3 ? 'bg-fuchsia-100 text-fuchsia-700' : 'bg-brand-100 text-brand-800'}`}>{x}</span>
                  {i < a.length - 1 && <ArrowRight className="h-4 w-4 text-ink-500" />}
                </span>
              ))}
              <Badge className="bg-white ring-1 ring-slate-200">SLA {result.slaHours}h</Badge>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RoutingRules() {
  const { data, loading, error, reload } = useFetch('/routing-rules');
  const [editing, setEditing] = useState(null);
  const remove = async (r) => {
    if (!window.confirm('Delete this routing rule?')) return;
    try {
      await api.delete(`/routing-rules/${r._id}`);
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return (
    <Page>
      <PageHeader
        title="Complaint routing"
        subtitle="Category → Department → Jurisdiction → Officer → Escalation authority. Configurable because structures differ by state and municipality."
        actions={
          <button className="btn-primary" onClick={() => setEditing({})}>
            <Plus className="h-4 w-4" /> New rule
          </button>
        }
      />
      <div className="mb-6">
        <RoutePreview />
      </div>
      <Async loading={loading} error={error} onRetry={reload}>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wider text-ink-500">
              <tr>
                <th className="px-4 py-3">Complaint</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Jurisdiction</th>
                <th className="px-4 py-3">Primary authority</th>
                <th className="px-4 py-3">Escalation</th>
                <th className="px-4 py-3">SLA (L/M/H/C)</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.items?.map((r) => (
                <tr key={r._id} className={r.active ? '' : 'opacity-50'}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <CategoryIcon category={r.category} size="h-8 w-8" />
                      <div>
                        <p className="font-medium">{r.subType || 'Any issue'}</p>
                        <p className="text-xs text-ink-500">{categoryLabel(r.category)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{r.department}</td>
                  <td className="px-4 py-3 text-xs">{r.jurisdiction?.ward || r.jurisdiction?.district || 'Any'}</td>
                  <td className="px-4 py-3 font-medium">{r.primaryRole}</td>
                  <td className="px-4 py-3">
                    <Badge className="bg-fuchsia-50 text-fuchsia-700">{r.escalationRole}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {r.slaHours.low}/{r.slaHours.medium}/{r.slaHours.high}/{r.slaHours.critical}h
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button className="btn-ghost px-2 py-1" onClick={() => setEditing(r)} aria-label="Edit">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button className="btn-ghost px-2 py-1 text-rose-600" onClick={() => remove(r)} aria-label="Delete">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Async>
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?._id ? 'Edit routing rule' : 'New routing rule'} wide>
        {editing && <RuleForm rule={editing} onClose={() => setEditing(null)} onSaved={reload} />}
      </Modal>
    </Page>
  );
}
