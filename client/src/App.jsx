import { Link, Route, Routes } from 'react-router-dom';
import Layout, { Page } from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import { Login, Register } from './pages/Auth';
import Transparency from './pages/Transparency';
import Services from './pages/Services';
import Dashboard from './pages/Dashboard';
import ReportIssue from './pages/ReportIssue';
import Complaints from './pages/Complaints';
import ComplaintDetail from './pages/ComplaintDetail';
import RoutingRules from './pages/admin/RoutingRules';
import Users from './pages/admin/Users';
import { EmptyState } from './components/ui';

function NotFound() {
  return (
    <Page>
      <EmptyState title="Page not found">
        <Link to="/" className="font-semibold text-brand-700 hover:underline">
          Go home
        </Link>
      </EmptyState>
    </Page>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="transparency" element={<Transparency />} />
        <Route path="services" element={<Services />} />
        <Route element={<ProtectedRoute />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="complaints" element={<Complaints />} />
          <Route path="complaints/:id" element={<ComplaintDetail />} />
        </Route>
        <Route element={<ProtectedRoute roles={['citizen']} />}>
          <Route path="report" element={<ReportIssue />} />
        </Route>
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="admin/routing" element={<RoutingRules />} />
          <Route path="admin/users" element={<Users />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
