import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import axios from 'axios';
import { useLiveEffect } from '../lib/liveUpdates';
import '../styles/support.css';
const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;
export default function AdminActivityBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState('');
  const root = useRef(null);
  const navigate = useNavigate();
  const load = useCallback(async () => {
    try {
      const [list, unread] = await Promise.all([axios.get(`${API}/notifications/my-notifications`), axios.get(`${API}/notifications/unread-count`)]);
      setItems(list.data); setCount(unread.data.count); setError('');
    } catch { setError('Could not load updates. Please try again.'); }
  }, []);
  useEffect(() => { const timer = setInterval(load, 15000); return () => clearInterval(timer); }, [load]);
  useLiveEffect(() => { load(); }, [load]);
  useEffect(() => {
    const close = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key); };
  }, []);
  const follow = async (item) => {
    try { if (!item.read) await axios.patch(`${API}/notifications/${item.id}/read`); await load(); }
    catch { setError('Could not mark this update as read.'); }
    if (item.link) {
      const link = item.link.replace(/^\/admin\//, '/dashboard/admin/');
      if (link.startsWith('/dashboard/admin/') && !link.includes('://')) { setOpen(false); navigate(link); }
    }
  };
  return <div ref={root} className="admin-activity"><button className="admin-activity-toggle" aria-label="Admin notifications" aria-expanded={open} onClick={() => { setOpen(!open); load(); }}><Bell size={20} />{count > 0 && <span>{count > 99 ? '99+' : count}</span>}</button>
    {open && <section className="admin-activity-panel" aria-label="Admin updates"><header><strong>Notifications</strong><button onClick={async () => { try { await axios.post(`${API}/notifications/mark-all-read`); await load(); } catch { setError('Could not mark updates as read.'); } }}>Mark all read</button></header>
      <button className="admin-activity-view-all" onClick={() => { setOpen(false); navigate('/dashboard/admin/notifications'); }}>View all notifications →</button>
      {error && <p role="alert">{error} <button onClick={load}>Retry</button></p>}
      {!items.length && !error && <p>No updates for your role yet.</p>}
      {items.map((item) => <button key={item.id} className={`admin-activity-item${item.read ? '' : ' is-unread'}`} onClick={() => follow(item)}><strong>{item.title}</strong><span>{item.message}</span><time>{new Date(item.created_at).toLocaleString()}</time></button>)}
    </section>}
  </div>;
}
