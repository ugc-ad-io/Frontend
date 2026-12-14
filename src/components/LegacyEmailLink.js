import { Navigate, useLocation } from 'react-router-dom';
import { resolveNotifLink } from '../utils/notificationLinks';

// Email links are opened directly, without going through the notification bell.
// Keep previously sent URLs working after routes are renamed.
export default function LegacyEmailLink({ children }) {
  const { pathname, search, hash } = useLocation();
  const current = pathname + search + hash;
  const target = resolveNotifLink(current);
  return target !== current ? <Navigate to={target} replace /> : children;
}
