import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../context/MetaContext';
import api, { errMsg } from '../api/client';
import { Logo } from '../components/Layout';

const DEMO = [
  ['Citizen', 'citizen@pulse.dev'],
  ['Roads Officer', 'roads.officer@pulse.dev'],
  ['SDM / DM', 'sdm@pulse.dev'],
  ['Admin', 'admin@pulse.dev'],
];

function Shell({ title, subtitle, children }) {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-10">
      <div className="card w-full max-w-md p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

function OtpVerificationForm({
  email,
  redirectTo = '/report',
  onBack,
  onVerified,
}) {
  const { setUser, setToken } = useAuth();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    const trimmedCode = code.trim();
    if (!trimmedCode) {
      toast.error('Please enter the 6-digit verification code.');
      return;
    }

    setVerifying(true);
    try {
      const res = await api.post('/auth/verify-email', { email, code: trimmedCode });
      const data = res?.data ?? res;

      if (data?.token) {
        localStorage.setItem('token', data.token);
        if (typeof setToken === 'function') setToken(data.token);
      }
      if (data?.user && typeof setUser === 'function') {
        setUser(data.user);
      }

      toast.success('Email verified! Welcome to Public Pulse.');
      if (typeof onVerified === 'function') {
        onVerified(data);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      const res = await api.post('/auth/resend-verification', { email });
      const data = res?.data ?? res;
      toast.success(data?.message || 'A new verification code has been sent.');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={handleVerify} className="space-y-4">
      <div className="rounded-lg bg-slate-50 p-3 text-sm text-ink-600">
        We sent a 6-digit code to <span className="font-semibold text-ink-900">{email}</span>. It expires in 15 minutes.
      </div>

      <div>
        <label className="label" htmlFor="otpCode">6-digit verification code</label>
        <input
          id="otpCode"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="[0-9]{6}"
          placeholder="123456"
          className="input tracking-widest text-center text-lg font-semibold"
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
      </div>

      <button type="submit" className="btn-primary w-full py-2.5" disabled={verifying || resending}>
        {verifying ? 'Verifying…' : 'Verify email'}
      </button>

      <div className="flex items-center justify-between pt-1 text-sm">
        <button
          type="button"
          className="font-semibold text-brand-700 hover:underline disabled:opacity-50"
          disabled={resending || verifying}
          onClick={handleResend}
        >
          {resending ? 'Sending…' : 'Resend code'}
        </button>

        {onBack && (
          <button
            type="button"
            className="text-ink-500 hover:underline"
            disabled={verifying || resending}
            onClick={onBack}
          >
            Back
          </button>
        )}
      </div>
    </form>
  );
}

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');

  const destination = location.state?.from || '/dashboard';

  const submit = async (e, creds = form) => {
    e?.preventDefault();
    setBusy(true);
    try {
      const u = await login(creds.email, creds.password);
      toast.success(`Welcome, ${u.name.split(' ')[0]}`);
      navigate(destination, { replace: true });
    } catch (err) {
      const status = err?.response?.status ?? err?.status;
      const payload = err?.response?.data ?? err?.data ?? err;
      const code = payload?.code;

      if (status === 403 && code === 'EMAIL_NOT_VERIFIED') {
        const targetEmail = payload?.email || creds.email;
        setUnverifiedEmail(targetEmail);
        toast.error(payload?.error || 'Please verify your email before logging in.');
      } else {
        toast.error(errMsg(err));
      }
    } finally {
      setBusy(false);
    }
  };

  if (unverifiedEmail) {
    return (
      <Shell
        title="Verify your email"
        subtitle="Your account needs email verification before you can sign in."
      >
        <OtpVerificationForm
          email={unverifiedEmail}
          redirectTo={destination}
          onBack={() => setUnverifiedEmail('')}
        />
      </Shell>
    );
  }

  return (
    <Shell title="Log in" subtitle="Citizens, officers and administrators sign in here.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" className="input" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </div>
        <button className="btn-primary w-full py-2.5" disabled={busy}>
          {busy ? 'Signing in…' : 'Log in'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-500">
        New here?{' '}
        <Link to="/register" className="font-semibold text-brand-700 hover:underline">
          Create a citizen account
        </Link>
      </p>
      <div className="mt-6 border-t border-slate-100 pt-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">Demo accounts (password Pulse@123)</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {DEMO.map(([label, email]) => (
            <button key={email} type="button" className="btn-secondary px-2 py-1.5 text-xs" disabled={busy} onClick={() => submit(null, { email, password: 'Pulse@123' })}>
              {label}
            </button>
          ))}
        </div>
      </div>
    </Shell>
  );
}

export function Register() {
  const { register } = useAuth();
  const { wards } = useMeta();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', ward: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await register(form);
      if (result?.requiresVerification) {
        setPendingEmail(result.email || form.email);
        toast.success(result.message || 'Verification code sent to your email.');
        return;
      }
      toast.success('Account created');
      navigate('/report');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (pendingEmail) {
    return (
      <Shell
        title="Verify your email"
        subtitle="Enter the 6-digit code sent to finish creating your account."
      >
        <OtpVerificationForm
          email={pendingEmail}
          redirectTo="/report"
          onBack={() => setPendingEmail('')}
        />
      </Shell>
    );
  }

  return (
    <Shell title="Create your account" subtitle="Report issues, rate services and track progress.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" className="input" required value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label" htmlFor="remail">Email</label>
          <input id="remail" type="email" className="input" required value={form.email} onChange={set('email')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="phone">Phone (optional)</label>
            <input id="phone" className="input" value={form.phone} onChange={set('phone')} />
          </div>
          <div>
            <label className="label" htmlFor="ward">Your ward</label>
            <select id="ward" className="input" value={form.ward} onChange={set('ward')}>
              <option value="">Select…</option>
              {wards.map((w) => (
                <option key={w.name}>{w.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="rpass">Password</label>
          <input id="rpass" type="password" minLength={6} className="input" required value={form.password} onChange={set('password')} />
          <p className="mt-1 text-xs text-ink-500">At least 6 characters.</p>
        </div>
        <button className="btn-primary w-full py-2.5" disabled={busy}>
          {busy ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-ink-500">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </Shell>
  );
}
