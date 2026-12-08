import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, Bell, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { timeAgo } from '../lib/format';

const NAV = {
  guest: [
    ['/transparency', 'Transparency'],
    ['/services', 'Services'],
  ],
  citizen: [
    ['/dashboard', 'Dashboard'],
    ['/report', 'Report issue'],
    ['/complaints', 'My complaints'],
    ['/services', 'Rate services'],
    ['/transparency', 'Transparency'],
  ],
  authority: [
    ['/dashboard', 'Dashboard'],
    ['/complaints', 'My inbox'],
    ['/transparency', 'Transparency'],
  ],
  admin: [
    ['/dashboard', 'Overview'],
    ['/complaints', 'All complaints'],
    ['/admin/routing', 'Routing rules'],
    ['/admin/users', 'Users'],
    ['/services', 'Services'],
    ['/transparency', 'Transparency'],
  ],
};

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-[19px] font-extrabold tracking-tight text-ink-900">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
        <Activity className="h-5 w-5" />
      </span>
      Public<span className="-ml-1.5 text-brand-700">Pulse</span>
    </Link>
  );
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ items: [], unread: 0 });
  const ref = useRef(null);
  const navigate = useNavigate();

  const load = () =>
    api
      .get('/notifications')
      .then((r) => setData(r.data))
      .catch(() => {
        /* bell stays as it was; not worth interrupting the page */
      });

  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) await load();
  };
  const readAll = async () => {
    await api.patch('/notifications/read-all');
    load();
  };

  return (
    <div className="relative" ref={ref}>
      <button className="btn-ghost relative px-2.5" onClick={toggle} aria-label="Notifications">
        <Bell className="h-5 w-5" />
        {data.unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {data.unread > 9 ? '9+' : data.unread}
          </span>
        )}
      </button>
      {open && (
        <div className="card absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            {data.unread > 0 && (
              <button className="text-xs font-semibold text-brand-700 hover:underline" onClick={readAll}>
                Mark all read
              </button>
            )}
          </div>
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {data.items.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-500">No notifications yet.</li>}
            {data.items.map((n) => (
              <li key={n._id}>
                <button
                  className={`block w-full px-4 py-3 text-left text-sm hover:bg-slate-50 ${n.read ? 'text-ink-500' : 'bg-brand-50/40 text-ink-900'}`}
                  onClick={async () => {
                    setOpen(false);
                    await api.patch(`/notifications/${n._id}/read`).catch(() => {});
                    load();
                    if (n.complaint) navigate(`/complaints/${n.complaint}`);
                  }}
                >
                  {n.message}
                  <span className="mt-0.5 block text-xs text-ink-500">{timeAgo(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const [menu, setMenu] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const links = NAV[user?.role || 'guest'];
  const linkCls = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-800' : 'text-ink-700 hover:bg-slate-100'}`;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <Logo />
          <nav className="ml-4 hidden flex-1 items-center gap-1 lg:flex">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} className={linkCls}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {user ? (
              <>
                <NotificationBell />
                <div className="hidden text-right sm:block">
                  <p className="text-sm font-semibold leading-tight">{user.name}</p>
                  <p className="text-xs capitalize text-ink-500">{user.designation || user.role}</p>
                </div>
                <button
                  className="btn-ghost px-2.5"
                  title="Log out"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">
                  Log in
                </Link>
                <Link to="/register" className="btn-primary hidden sm:inline-flex">
                  Get started
                </Link>
              </>
            )}
            <button className="btn-ghost px-2.5 lg:hidden" onClick={() => setMenu(!menu)} aria-label="Menu">
              {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {menu && (
          <nav className="flex flex-col gap-1 border-t border-slate-200 px-4 py-3 lg:hidden" onClick={() => setMenu(false)}>
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} className={linkCls}>
                {label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className="flex-1">
        {/* Page transition: each route fades and rises in. */}
        <motion.div key={location.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
          <Outlet />
        </motion.div>
      </main>
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-ink-500">
        Public Pulse · Report → Rate → Track → Escalate → Resolve
      </footer>
    </div>
  );
}

export const Page = ({ children }) => <div className="mx-auto w-full max-w-7xl px-4 py-8">{children}</div>;
