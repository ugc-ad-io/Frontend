import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { ArrowLeft, X } from 'lucide-react';
import { useAuth } from '../App';
import { can } from '../utils/adminRoles';
import { SUPPORT_EVENT } from '../utils/supportEvents';
import '../styles/support.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api/support/tickets`;
const requestId = () => window.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`;
const errorText = (e) => typeof e.response?.data?.detail === 'string' ? e.response.data.detail : 'Could not connect to support. Please try again.';

export function SupportDesk({ context = {}, onClose }) {
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const [tickets, setTickets] = useState([]);
  const [selected, setSelected] = useState(context.ticketId || null);
  const [creating, setCreating] = useState(!admin && !context.ticketId && !!(context.dealId || context.newTicket));
  const [subject, setSubject] = useState((context.subject || '').slice(0, 160));
  const [draft, setDraft] = useState('');
  const [thread, setThread] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const attempt = useRef(null);
  const sequence = useRef(0);
  const latestRead = useRef(0);
  const end = useRef(null);
  const refreshList = useCallback(async () => {
    const { data } = await axios.get(API);
    setTickets(data);
  }, []);
  const refreshThread = useCallback(async (id, generation) => {
    const read = ++latestRead.current;
    const { data } = await axios.get(`${API}/${id}`);
    if (generation !== sequence.current || read !== latestRead.current) return;
    setThread((previous) => {
      if (!previous || previous.ticket.id !== id) return data;
      const latest = new Map(data.messages.map((message) => [message.id, message]));
      const older = previous.messages.filter((message) => !latest.has(message.id));
      return { ...data, messages: [...older, ...data.messages], has_more: older.length ? previous.has_more : data.has_more };
    });
    const last = data.messages[data.messages.length - 1];
    if (last) axios.post(`${API}/${id}/read`, null, { params: { message_id: last.id } }).catch(() => {});
  }, []);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try { await refreshList(); }
      catch (e) { if (alive) setError(errorText(e)); }
      finally { if (alive) setLoading(false); }
    };
    load();
    const timer = setInterval(load, 10000);
    return () => { alive = false; clearInterval(timer); };
  }, [refreshList]);
  useEffect(() => {
    const generation = ++sequence.current;
    setThread(null);
    if (!selected) return undefined;
    const load = () => refreshThread(selected, generation).catch((e) => { if (generation === sequence.current) setError(errorText(e)); });
    load();
    const timer = setInterval(load, 5000);
    return () => { sequence.current++; clearInterval(timer); };
  }, [selected, refreshThread]);
  const lastMessageId = thread?.messages?.[thread.messages.length - 1]?.id;
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [lastMessageId]);
  const select = (id) => { setSelected(id); setCreating(false); setDraft(''); setError(''); attempt.current = null; };
  const submit = async (event) => {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    setBusy(true); setError('');
    const payload = { message: draft.trim(), ...(creating ? { subject: subject.trim(), deal_id: context.dealId || null } : {}) };
    const key = JSON.stringify([selected, payload]);
    if (attempt.current?.key !== key) attempt.current = { key, id: requestId() };
    try {
      if (creating) {
        const { data } = await axios.post(API, { ...payload, request_id: attempt.current.id });
        select(data.ticket.id);
      } else {
        await axios.post(`${API}/${selected}/messages`, { ...payload, request_id: attempt.current.id });
        setDraft(''); attempt.current = null;
        await refreshThread(selected, sequence.current);
      }
      await refreshList();
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  const closeTicket = async () => {
    setBusy(true); setError('');
    try { await axios.patch(`${API}/${selected}`, { status: 'closed' }); await refreshThread(selected, sequence.current); await refreshList(); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  const earlier = async () => {
    const id = selected; const generation = sequence.current;
    setBusy(true);
    try {
      const { data } = await axios.get(`${API}/${id}`, { params: { before: thread.messages[0].id } });
      if (generation === sequence.current) setThread((previous) => ({ ...previous, messages: [...data.messages, ...previous.messages], has_more: data.has_more }));
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  return <section className="support-desk" aria-label={admin ? 'Support inbox' : 'Contact support'}>
    <header className="support-head">
      {(selected || creating) && <button type="button" disabled={busy} aria-label="Back to tickets" onClick={() => { select(null); }}><ArrowLeft size={18} /></button>}
      <div><strong>{creating ? 'Raise a support ticket' : selected ? (thread?.ticket.subject || 'Support conversation') : admin ? 'Support inbox' : 'Your support tickets'}</strong><small>{selected ? `Ticket ${selected.slice(0, 8)} · ${thread?.ticket.status || 'Loading'}` : 'Private conversations with the support team'}</small></div>
      {onClose && <button type="button" aria-label="Close support" onClick={onClose}><X size={20} /></button>}
    </header>
    {error && <p role="alert" className="support-error">{error}</p>}
    {!selected && !creating && <div className="support-list">
      {!admin && <button className="support-primary" onClick={() => { setCreating(true); setDraft(''); setError(''); }}>Raise a ticket</button>}
      {loading && <p>Loading tickets…</p>}
      {!loading && !tickets.length && <p>No support tickets yet.</p>}
      {tickets.map((ticket) => <button key={ticket.id} className="support-ticket" onClick={() => select(ticket.id)}>
        <strong>{ticket.unread && <span aria-label="Unread">● </span>}{ticket.subject}</strong>
        <small>{admin && `${ticket.requester_name} (${ticket.requester_role === 'business' ? 'Brand' : 'Creator'}) · `}{ticket.campaign_name || 'General support'}</small>
        <small>{ticket.status} · {new Date(ticket.updated_at).toLocaleString()}</small>
      </button>)}
    </div>}
    {selected && <>
      {thread && <div className="support-context">{admin && <span>{thread.ticket.requester_name} · {thread.ticket.requester_role === 'business' ? 'Brand' : 'Creator'}</span>}{thread.ticket.campaign_name && <span>Campaign: {thread.ticket.campaign_name}</span>}{admin && can(user, 'manage_support', 'edit') && thread.ticket.status === 'open' && <button disabled={busy} onClick={closeTicket}>Resolve ticket</button>}</div>}
      <div className="support-messages" aria-live="polite">
        {!thread && <p>Loading conversation…</p>}
        {thread?.has_more && <button disabled={busy} onClick={earlier}>Load earlier messages</button>}
        {thread?.messages.map((message) => <article key={message.id} className={`support-message${message.sender_id === user?.id ? ' is-mine' : ''}`}>
          <small>{message.sender_id === user?.id ? 'You' : message.sender_role === 'admin' ? `${message.sender_name} · Admin` : message.sender_name}</small>
          <p>{message.message}</p><time>{new Date(message.created_at).toLocaleString()}</time>
        </article>)}<div ref={end} />
      </div>
      {thread && !thread.can_reply && <p className="support-context">{thread.ticket.status === 'closed' ? 'This ticket is resolved. Raise a new ticket if you need more help.' : 'Your role has view-only access to support.'}</p>}
    </>}
    {(creating || (selected && thread?.can_reply)) && <form className="support-compose" onSubmit={submit}>
      {creating && <label>Subject<input required maxLength={160} value={subject} onChange={(e) => setSubject(e.target.value)} disabled={busy} /></label>}
      <label>{creating ? 'How can we help?' : 'Message'}<textarea required maxLength={5000} rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} disabled={busy} /></label>
      <button className="support-primary" disabled={busy || !draft.trim() || (creating && !subject.trim())}>{busy ? 'Sending…' : creating ? 'Raise ticket & start chat' : 'Send message'}</button>
    </form>}
  </section>;
}

export default function SupportChatHost() {
  const { user } = useAuth();
  const [context, setContext] = useState(null);
  const closeButton = useRef(null);
  useEffect(() => { setContext(null); }, [user?.id]);
  useEffect(() => {
    const open = (event) => setContext(event.detail || {});
    window.addEventListener(SUPPORT_EVENT, open);
    return () => window.removeEventListener(SUPPORT_EVENT, open);
  }, []);
  useEffect(() => {
    if (!context) return undefined;
    const oldFocus = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.querySelector('button')?.focus();
    const key = (event) => {
      if (event.key === 'Escape') setContext(null);
      if (event.key === 'Tab') {
        const nodes = [...closeButton.current.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]')];
        if (nodes.length && event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); nodes[nodes.length - 1].focus(); }
        else if (nodes.length && !event.shiftKey && document.activeElement === nodes[nodes.length - 1]) { event.preventDefault(); nodes[0].focus(); }
      }
    };
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = overflow; window.removeEventListener('keydown', key); oldFocus?.focus?.(); };
  }, [context]);
  if (!context || !['creator', 'business'].includes(user?.role)) return null;
  return createPortal(<div className="support-overlay" onClick={() => setContext(null)}><div ref={closeButton} tabIndex={-1} className="support-drawer" role="dialog" aria-modal="true" aria-label="Support chat" onClick={(e) => e.stopPropagation()}><SupportDesk key={JSON.stringify(context)} context={context} onClose={() => setContext(null)} /></div></div>, document.body);
}
