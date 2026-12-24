import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { mediaUrl } from '../utils/mediaUrl';
import { returnCard, dealReturnCall, RETURN_STEP } from '../utils/dealReturn';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

// Brand side of a damaged / wrong product: see the creator's report + video, ask for the
// product back, then confirm it arrived. POST /deals/{deal_id}/return/{request|received}.
// `app` picks the phone-app class names, otherwise the website's.
export default function BrandReturnPanel({ deal, onChanged, app = false }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const damage = [...(deal?.action_cards || [])].reverse().find((c) => c.type === 'damage_report' && c.status === 'open');
  const ret = returnCard(deal);
  if (!deal?.deal_id || (!damage && !ret)) return null;
  const inFlight = Boolean(ret); // returnCard() only returns a return whose outcome is still open
  const run = async (action, body, ok) => {
    setBusy(true);
    if (await dealReturnCall(API, deal.deal_id, action, body, ok)) { setNote(''); await onChanged?.(); }
    setBusy(false);
  };
  const cx = app
    ? { box: 'ap-wk-warn', btn: 'ap-btn ap-btn--block', input: 'ap-input', muted: 'ap-wk-info' }
    : { box: 'bui-panel', btn: 'bui-btn bui-btn--ghost bui-btn--sm bui-btn--mt', input: '', muted: 'bui-note' };
  const Box = app ? 'div' : 'section';
  return (
    <Box className={cx.box} style={app ? { flexDirection: 'column', marginTop: 12 } : undefined} data-testid="brand-return-panel">
      <div className={app ? undefined : 'bui-panel-h'} style={app ? { display: 'flex', gap: 8, alignItems: 'center' } : undefined}>
        {app ? <><AlertTriangle size={16} /><strong>Product issue reported</strong></> : <h2 className="bui-panel-t">Product issue reported</h2>}
        {ret && <span className={app ? 'ap-pill ap-pill--muted' : 'bui-status'}>{RETURN_STEP[ret.status]}</span>}
      </div>
      {damage && (
        <p className={app ? undefined : 'bui-note'} style={{ margin: app ? 0 : undefined }}>
          The creator reported a damaged or wrong product{damage.message ? `: “${damage.message}”` : '.'}
          {(damage.attachment_urls || []).map((u, i) => <span key={u}>{i ? ', ' : ' '}<a href={mediaUrl(u)} target="_blank" rel="noreferrer">Evidence {i + 1}</a></span>)}
        </p>
      )}
      {!inFlight && damage && (
        <>
          <textarea className={cx.input || undefined} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the creator (how to pack it, deadline…)" aria-label="Return note" style={{ width: '100%', boxSizing: 'border-box', padding: 10, borderRadius: 10, border: '1px solid #c9c9e2', font: 'inherit' }} />
          <button type="button" className={cx.btn} disabled={busy} onClick={() => run('request', { message: note.trim() }, 'Return requested')}>{busy ? 'Sending…' : 'Request return'}</button>
          <p className={cx.muted} style={app ? { margin: 0 } : undefined}>Ask for the product back. The creator ships it and adds the tracking ID here. Or work it out in chat, or leave it with UGCad.</p>
        </>
      )}
      {ret?.status === 'requested' && <p className={cx.muted} style={app ? { margin: 0 } : undefined}>Waiting for the creator to ship the product back.</p>}
      {ret?.status === 'shipped' && (
        <>
          <p className={cx.muted} style={app ? { margin: 0 } : undefined}>Shipped back via <b>{ret.courier_name}</b>, tracking <b>{ret.tracking_id}</b>.</p>
          <button type="button" className={cx.btn} disabled={busy} onClick={() => run('received', {}, 'Return confirmed')}>{busy ? 'Saving…' : 'Mark return received'}</button>
        </>
      )}
      {ret?.status === 'received' && (
        <>
          <p className={cx.muted} style={app ? { margin: 0 } : undefined}>The returned product arrived. What should happen next?</p>
          <button type="button" className={cx.btn} disabled={busy} onClick={() => run('resolve', { outcome: 'replace' }, 'Replacement agreed. Ship the new product.')}>Send a replacement</button>
          <button type="button" className={cx.btn} disabled={busy} onClick={() => run('resolve', { outcome: 'refund' }, 'Refund requested. UGCad will review.')}>Cancel and ask for a refund</button>
          <p className={cx.muted} style={app ? { margin: 0 } : undefined}>Replacement: you ship a new product from Shipping. Refund: UGCad reviews and refunds the held money.</p>
        </>
      )}
    </Box>
  );
}
