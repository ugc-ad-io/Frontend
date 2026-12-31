import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { apiErrorMessage } from '../utils/apiError';
import '../styles/admin-notifications.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

const CHANNELS = [['notification', 'Notification'], ['email', 'Email'], ['both', 'Both']];
const AUDIENCES = [['brand', 'Brands', ['business']], ['creator', 'Creators', ['creator']], ['both', 'Both', ['business', 'creator']]];
const EMPTY = { channel: 'notification', audience: 'brand', title: '', message: '', link: '' };

// "New notification" form: an admin message to brands, creators or both.
export default function AdminNewNotification({ onClose }) {
  const [form, setForm] = useState(EMPTY);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  // Any edit cancels the confirmation, so what is confirmed is what is sent.
  const set = (key, value) => { setConfirming(false); setForm((f) => ({ ...f, [key]: value })); };
  const [, audienceName, roles] = AUDIENCES.find(([k]) => k === form.audience);
  const who = form.audience === 'both' ? 'all brands and creators' : `all ${audienceName.toLowerCase()}`;
  const ready = form.title.trim() && form.message.trim();

  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    if (!confirming) { setConfirming(true); return; }
    setBusy(true);
    try {
      const { data } = await axios.post(`${API}/admin/broadcast-notification`, {
        channel: form.channel, target_roles: roles,
        title: form.title.trim(), message: form.message.trim(), link: form.link.trim() || null,
      });
      toast.success(data.message);
      onClose();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not send the notification'));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  const choice = (label, key, options) => (
    <fieldset>
      <legend>{label}</legend>
      {options.map(([value, text]) => (
        <label key={value}><input type="radio" name={key} value={value} checked={form[key] === value} onChange={() => set(key, value)} /> {text}</label>
      ))}
    </fieldset>
  );

  return (
    <form className="admin-notifications-new" onSubmit={submit} aria-label="New notification">
      {choice('Send as', 'channel', CHANNELS)}
      {choice('Send to', 'audience', AUDIENCES)}
      <label>Title<input value={form.title} maxLength={120} onChange={(e) => set('title', e.target.value)} /></label>
      <label>Message<textarea rows={4} value={form.message} maxLength={2000} onChange={(e) => set('message', e.target.value)} /></label>
      <label>Link (optional)<input value={form.link} placeholder="/settings" onChange={(e) => set('link', e.target.value)} /></label>
      {confirming && <p role="alert">This goes to {who} and can't be undone. Press Confirm to send.</p>}
      <div>
        <button type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button type="submit" className="is-primary" disabled={!ready || busy}>{busy ? 'Sending…' : confirming ? 'Confirm send' : 'Send'}</button>
      </div>
    </form>
  );
}
