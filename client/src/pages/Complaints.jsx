import { Link } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Page } from '../components/Layout';
import { PageHeader } from '../components/ui';
import ComplaintList from '../components/ComplaintList';

const COPY = {
  citizen: ['My complaints', 'Everything you have reported and where it stands.'],
  authority: ['My inbox', 'Complaints routed or escalated to you. Overdue items need action first.'],
  admin: ['All complaints', 'Every complaint in the system, with routing and SLA status.'],
};

export default function Complaints() {
  const { user } = useAuth();
  const [title, subtitle] = COPY[user.role];
  return (
    <Page>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          user.role === 'citizen' && (
            <Link to="/report" className="btn-primary">
              <PlusCircle className="h-4 w-4" /> Report an issue
            </Link>
          )
        }
      />
      <ComplaintList showPeople={user.role !== 'citizen'} initialStatus={user.role === 'authority' ? 'OPEN' : ''} />
    </Page>
  );
}
