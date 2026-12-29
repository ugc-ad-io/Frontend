import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Plus, RefreshCw } from 'lucide-react';
import axios from 'axios';
import AdminLayout from '../components/AdminLayout';
import { publishLiveUpdate } from '../lib/liveUpdates';
import AdminNewNotification from '../components/AdminNewNotification';
import { useAuth } from '../App';
import { can } from '../utils/adminRoles';
import '../styles/admin-notifications.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api/notifications`;
const PAGE_SIZE = 50;

export default function AdminNotifications() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [composing, setComposing] = useState(false);
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setItems([]);
    axios.get(`${API}/my-notifications`, { signal: controller.signal,
      params: { offset: page * PAGE_SIZE, limit: PAGE_SIZE + 1, unread_only: tab === 'unread' },
    }).then(({ data }) => {
      if (controller.signal.aborted) return;
      setItems(data.slice(0, PAGE_SIZE)); setHasNext(data.length > PAGE_SIZE);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Could not load notifications. Please try again.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tab, page, revision]);

  const markRead = async (item) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await axios.patch(`${API}/${encodeURIComponent(item.id)}/read`);
      setItems(current => current.map(n => n.id === item.id ? { ...n, read: true } : n));
      publishLiveUpdate();
      if (tab === 'unread') { setPage(0); setRevision(r => r + 1); }
    } catch { setError('Could not mark this notification as read. Please try again.'); }
    finally { setBusy(false); }
  };
  const markAll = async () => {
    setBusy(true); setError('');
    try {
      await axios.post(`${API}/mark-all-read`);
      publishLiveUpdate(); setPage(0); setRevision(r => r + 1);
    } catch { setError('Could not mark notifications as read. Please try again.'); }
    finally { setBusy(false); }
  };
  const open = (item) => {
    if (!item.read) markRead(item);
    const link = (item.link || '').replace(/^\/admin\//, '/dashboard/admin/');
    if (link.startsWith('/dashboard/admin/') && !link.includes('://')) navigate(link);
  };

  return <AdminLayout><section className="admin-notifications" aria-label="Notification inbox">
    <div className="admin-notifications-toolbar">
      <div className="admin-notifications-tabs" role="group" aria-label="Filter notifications">
        {['all', 'unread'].map(value => <button key={value} aria-pressed={tab === value} disabled={busy} onClick={() => { setTab(value); setPage(0); }}>{value === 'all' ? 'All notifications' : 'Unread'}</button>)}
      </div>
      <div className="admin-notifications-actions">
        {can(user, 'user_management') && <button aria-expanded={composing} onClick={() => setComposing(v => !v)}><Plus size={16} />New notification</button>}
        <button disabled={loading || busy} onClick={() => setRevision(r => r + 1)}><RefreshCw size={16} />Refresh</button>
        <button disabled={loading || busy || !items.length} onClick={markAll}><CheckCheck size={17} />Mark all read</button>
      </div>
    </div>
    {composing && <AdminNewNotification onClose={() => setComposing(false)} />}
    {error && <div className="admin-notifications-error" role="alert">{error}<button onClick={() => setRevision(r => r + 1)}>Retry</button></div>}
    {loading ? <p className="admin-notifications-empty" role="status">Loading notifications…</p> : <>
      {!items.length && !error && <div className="admin-notifications-empty"><Bell size={30} /><h2>{tab === 'unread' ? 'You’re all caught up' : 'No notifications here'}</h2><p>{page ? 'Go back to see earlier pages.' : 'New updates will appear here.'}</p></div>}
      <div className="admin-notifications-list">{items.map(item => <article key={item.id} className={`admin-notifications-row${item.read ? '' : ' is-unread'}`}>
        <div className="admin-notifications-icon"><Bell size={20} /></div>
        <div className="admin-notifications-content"><button className="admin-notifications-open" onClick={() => open(item)} disabled={busy}>
          <strong>{item.title}{!item.read && <span className="admin-notifications-dot" aria-label="Unread" />}</strong>
          <span>{item.message}</span>
        </button><time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</time>
          {!item.read && <button className="admin-notifications-mark" onClick={() => markRead(item)} disabled={busy}>Mark as read</button>}
        </div>
      </article>)}</div>
      {!error && (page > 0 || hasNext) && <nav className="admin-notifications-pagination" aria-label="Notification pages"><button disabled={page === 0 || busy} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page + 1}</span><button disabled={!hasNext || busy} onClick={() => setPage(p => p + 1)}>Next</button></nav>}
    </>}
  </section></AdminLayout>;
}
