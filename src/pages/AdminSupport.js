import { useSearchParams } from 'react-router-dom';
import AdminLayout from '../components/AdminLayout';
import { SupportDesk } from '../components/SupportDesk';
export default function AdminSupport() {
  const [params] = useSearchParams();
  return <AdminLayout><SupportDesk key={params.get('ticket') || 'list'} context={{ ticketId: params.get('ticket') }} /></AdminLayout>;
}
