import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus } from 'lucide-react';
import api, { errMsg } from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { useMeta } from '../../context/MetaContext';
import { Page } from '../../components/Layout';
import { Async, Badge, Modal, PageHeader } from '../../components/ui';

const ROLE_CLS = { admin: 'bg-violet-100 text-violet-700', authority: 'bg-brand-100 text-brand-800', citizen: 'bg-slate-100 text-slate-700' };

function NewUser({ onClose, onSaved }) {
  const meta = useMeta();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'authority', designation: '', department: '', ward: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', { ...form, jurisdiction: { state: meta.state, district: meta.district, ward: form.ward } });
      toast.success('User created');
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
          <label className="label">Name</label>
          <input className="input" required value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label">Email</label>
          <input type="email" className="input" required value={form.email} onChange={set('email')} />
        </div>
        <div>
          <label className="label">Temporary password</label>
          <input className="input" required minLength={6} value={form.password} onChange={set('password')} />
        </div>
        <div>
          <label className="label">Role</label>
          <select className="input" value={form.role} onChange={set('role')}>
            <option value="authority">Authority (officer)</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        {form.role === 'authority' && (
          <>
            <div>
              <label className="label">Designation</label>
              <input className="input" required placeholder="must match a routing rule, e.g. Roads Officer" value={form.designation} onChange={set('designation')} />
            </div>
            <div>
              <label className="label">Department</label>
              <input className="input" value={form.department} onChange={set('department')} />
            </div>
            <div className="sm:col-span-2">
              <label className="label">Jurisdiction</label>
              <select className="input" value={form.ward} onChange={set('ward')}>
                <option value="">Whole district ({meta.district})</option>
                {meta.wards.map((w) => (
                  <option key={w.name}>{w.name}</option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
      <button className="btn-primary w-full">Create user</button>
    </form>
  );
}

export default function Users() {
  const [role, setRole] = useState('authority');
  const [adding, setAdding] = useState(false);
  const { data, loading, error, reload } = useFetch('/users', { role });
  const toggle = async (u) => {
    try {
      await api.patch(`/users/${u._id}`, { active: !u.active });
      reload();
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return (
    <Page>
      <PageHeader
        title="Users"
        subtitle="Create officer accounts. The routing engine matches officers by designation and jurisdiction."
        actions={
          <button className="btn-primary" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> New user
          </button>
        }
      />
      <div className="mb-4 flex gap-2">
        {['authority', 'citizen', 'admin'].map((r) => (
          <button key={r} onClick={() => setRole(r)} className={`rounded-full px-3 py-1.5 text-sm font-medium capitalize ${role === r ? 'bg-brand-700 text-white' : 'bg-white ring-1 ring-slate-200'}`}>
            {r === 'authority' ? 'Authorities' : `${r}s`}
          </button>
        ))}
      </div>
      <Async loading={loading} error={error} onRetry={reload}>
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wider text-ink-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Designation / Dept.</th>
                <th className="px-4 py-3">Jurisdiction</th>
                <th className="px-4 py-3">Open load</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.items?.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.name}</p>
                    <p className="text-xs text-ink-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={ROLE_CLS[u.role]}>{u.role}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <p>{u.designation || '—'}</p>
                    <p className="text-xs text-ink-500">{u.department}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">{u.jurisdiction?.ward || u.jurisdiction?.district || '—'}</td>
                  <td className="px-4 py-3">{u.role === 'authority' ? u.openLoad : '—'}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggle(u)} className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${u.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                      {u.active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Async>
      <Modal open={adding} onClose={() => setAdding(false)} title="New user" wide>
        <NewUser onClose={() => setAdding(false)} onSaved={reload} />
      </Modal>
    </Page>
  );
}
