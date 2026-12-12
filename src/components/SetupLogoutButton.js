import { LogOut } from 'lucide-react';
import { useAuth } from '../App';

export default function SetupLogoutButton() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <button type="button" onClick={logout} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0, minHeight: 40, padding: '8px 12px', border: '1px solid #c9c9e2', borderRadius: 8, background: '#fff', color: '#16165b', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
      <LogOut size={16} aria-hidden="true" /> Log out
    </button>
  );
}
