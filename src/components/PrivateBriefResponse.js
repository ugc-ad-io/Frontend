import { useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { apiErrorMessage } from '../utils/apiError';
import './PrivateBriefResponse.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

export default function PrivateBriefResponse({ deal, userId, onDone }) {
  const offer = deal?.private_offer;
  const card = offer?.card;
  const [mode, setMode] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [terms, setTerms] = useState({});
  if (!offer?.pending) return null;
  const canRespond = card && card.recipient_id === userId && ['open', 'pending'].includes(card.status);

  const submit = async (action) => {
    if (!canRespond || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (action === 'counter') {
        await axios.post(`${API}/chat/action-cards`, {
          recipient_id: card.sender_id, type: 'counter_offer', deal_id: deal.campaign.id,
          fields: { ...terms, modified_price: Number(terms.modified_price) },
        });
      }
      await axios.post(`${API}/chat/action-cards/${card.id}/respond`, {
        action, ...(action === 'reject' ? { decline_reason: reason, note } : {}),
      });
      toast.success(action === 'counter' ? 'Counteroffer sent. Waiting for the brand to respond.' : action === 'reject' ? 'Brief declined.' : 'Brief accepted.');
      setMode(null);
      await onDone();
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not respond to this brief'));
      await onDone();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const openCounter = () => {
    const f = card.fields || {};
    setTerms({ modified_price: f.modified_price ?? f.budget ?? deal.campaign.budget_max ?? '',
      revisions: f.revisions ?? '1', timeline: /^\d{4}-\d{2}-\d{2}$/.test(f.timeline || '') ? f.timeline : '',
      usage_rights: f.usage_rights || 'Organic social', diff_vs_original: '' });
    setMode('counter');
  };

  return (
    <section className="private-brief-response" aria-label="Private brief response">
      <h2>{canRespond ? 'Respond to this brief' : 'Counteroffer pending'}</h2>
      <p>{canRespond ? 'Accept the terms, propose a counteroffer, or decline.' : 'Waiting for the brand to respond. Video upload unlocks after the terms are accepted.'}</p>
      {canRespond && card.type === 'counter_offer' && <p>
        Proposed total: ₹{Number(card.fields?.modified_price || 0).toLocaleString('en-IN')}
        {' · '}Delivery: {card.fields?.timeline}{' · '}Revisions: {card.fields?.revisions}
        {' · '}Usage: {card.fields?.usage_rights}
      </p>}
      {canRespond && !mode && <div className="private-brief-actions">
        <button type="button" disabled={busy} onClick={() => submit('accept')}>Accept</button>
        <button type="button" disabled={busy} onClick={openCounter}>Counter</button>
        <button type="button" disabled={busy} onClick={() => setMode('decline')}>Decline</button>
      </div>}
      {canRespond && mode && <form onSubmit={(e) => { e.preventDefault(); submit(mode === 'counter' ? 'counter' : 'reject'); }}>
        {mode === 'counter' ? <>
          <label>Your total price (INR)<input type="number" min="1" step="0.01" required value={terms.modified_price} onChange={(e) => setTerms({ ...terms, modified_price: e.target.value })} /></label>
          <label>Revisions<input type="number" min="0" step="1" required value={terms.revisions} onChange={(e) => setTerms({ ...terms, revisions: e.target.value })} /></label>
          <label>Delivery date<input type="date" required value={terms.timeline} onChange={(e) => setTerms({ ...terms, timeline: e.target.value })} /></label>
          <label>Usage rights<input required value={terms.usage_rights} onChange={(e) => setTerms({ ...terms, usage_rights: e.target.value })} /></label>
          <label>Reason for counteroffer<textarea required value={terms.diff_vs_original} onChange={(e) => setTerms({ ...terms, diff_vs_original: e.target.value })} /></label>
        </> : <>
          <label>Reason<select required value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Choose a reason</option>
            <option value="not_my_niche">Not my niche</option><option value="budget">Budget doesn't fit</option>
            <option value="timeline">Timeline too short</option><option value="unavailable">Currently unavailable</option><option value="other">Other</option>
          </select></label>
          <label>Comment (optional)<textarea value={note} onChange={(e) => setNote(e.target.value)} /></label>
        </>}
        <div className="private-brief-actions">
          <button type="submit" disabled={busy}>{busy ? 'Sending…' : mode === 'counter' ? 'Send counteroffer' : 'Confirm decline'}</button>
          <button type="button" disabled={busy} onClick={() => setMode(null)}>Back</button>
        </div>
      </form>}
    </section>
  );
}
