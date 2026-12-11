import { Link, useSearchParams } from 'react-router-dom';
import { SupportDesk } from '../components/SupportDesk';
import { useAuth } from '../App';
export default function SupportCenter() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  return <main className="support-page"><Link to={user?.role === 'business' ? '/dashboard/business' : '/dashboard/creator'}>← Back to dashboard</Link><SupportDesk key={params.get('ticket') || 'list'} context={{ ticketId: params.get('ticket') }} /></main>;
}
