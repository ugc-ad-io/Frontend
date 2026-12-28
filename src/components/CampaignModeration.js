import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { PauseCircle, PlayCircle, Ban, Trash2, X } from 'lucide-react';
import { useAuth } from '../App';
import { can } from '../utils/adminRoles';
import { apiErrorMessage } from '../utils/apiError';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

export const ACTION_ICON = { pause: PauseCircle, resume: PlayCircle, ban: Ban, delete: Trash2 };

// Show the business's real company name - never their @username handle
// (business_nickname / brand_handle are the handle sources, so they're excluded).
export const brandName = (c) => String(c?.brand_name || c?.business_name || c?.company_name || '').replace(/^@+/, '').trim() || '-';

// Mirrors MODERATABLE_CAMPAIGN_STATUSES in the backend (server.py). Only a live brief
// can be held or banned; anything already finished is rejected there with a 400, so
// the buttons are not offered for it here either.
const MODERATABLE = ['active', 'in_progress', 'pending_approval', 'work_submitted'];

// What each action does, in the admin's words. `destructive` drives the red styling
// and forces the reason box to be filled before the button enables.
export const MOD_ACTIONS = {
  pause: {
    label: 'Hold', verb: 'Hold this campaign',
    blurb: 'Freezes the brief. Creators cannot bid while it is held, and you can lift it again at any time.',
  },
  resume: {
    label: 'Resume', verb: 'Resume this campaign',
    blurb: 'Lifts the hold and restores whatever status the brief had before it was held.',
  },
  ban: {
    label: 'Ban', verb: 'Ban this campaign', destructive: true,
    blurb: 'Terminal - the brief cannot be resumed. Any money already held in escrow stays put so you can release or refund it yourself.',
  },
  delete: {
    label: 'Delete', verb: 'Delete this campaign', destructive: true,
    blurb: 'Permanently removes the brief and its child records. Any escrow still reserved or held is refunded to the brand first.',
  },
};

// Hold / Resume / Ban / Delete for a campaign, shared by All Campaigns and Briefs.
export default function useCampaignModeration(onDone, isPhone) {
  const { user } = useAuth();
  // The campaign+action awaiting confirmation, e.g. { campaign, action: 'ban' }.
  const [pending, setPending] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  // Hold/resume/ban need review_applications; delete needs ban_users AND the founder
  // role (the backend enforces both - see admin_delete_campaign). Gating here keeps an
  // ops user from clicking a button that can only ever come back as a 403.
  const canModerate = can(user, 'review_applications', 'edit');
  const canDelete = can(user, 'ban_users', 'edit');

  // Which buttons make sense for this campaign's current state.
  const actionsFor = (c) => {
    const st = c.status;
    const acts = [];
    if (canModerate) {
      if (st === 'paused') acts.push('resume', 'ban');
      else if (st !== 'banned' && MODERATABLE.includes(st)) acts.push('pause', 'ban');
    }
    if (canDelete) acts.push('delete');
    return acts;
  };

  const runAction = async () => {
    if (!pending) return;
    const { campaign, action } = pending;
    const id = campaign.id;
    setBusy(true);
    try {
      let res;
      if (action === 'delete') {
        res = await axios.delete(`${API}/admin/campaigns/${id}`);
      } else {
        res = await axios.post(`${API}/admin/campaigns/${id}/${action}`, { reason: reason.trim() });
      }
      // Ban leaves held escrow alone on purpose, and says so in the response. Surface
      // that rather than letting an admin assume the money settled itself.
      if (res.data?.escrow_needs_manual_release) {
        toast.warning('Campaign banned - escrow still held', {
          description: `The ${res.data.escrow_status || 'held'} escrow was NOT refunded. Release or refund it from Financials.`,
          duration: 10000,
        });
      } else {
        // Deleting refunds any live escrow. Say how much went back, so the admin is not
        // left guessing whether the brand's money was handled.
        const refunded = Number(res.data?.refunded_to_brand || 0);
        if (action === 'delete' && refunded > 0) {
          toast.success(`Campaign deleted - ₹${refunded.toLocaleString('en-IN')} refunded to the brand`);
        } else {
          toast.success(res.data?.message || (action === 'delete' ? 'Campaign deleted' : 'Done'));
        }
      }
      setPending(null);
      setReason('');
      onDone();
    } catch (e) {
      // The backend returns a specific 400 when escrow blocks a delete. apiErrorMessage
      // pulls `detail` out, so the admin reads the real reason, not a generic failure.
      toast.error(apiErrorMessage(e, 'Could not complete that action'));
    } finally {
      setBusy(false);
    }
  };

  const ask = (campaign, action) => { setPending({ campaign, action }); setReason(''); };

  const sheet = () => (
    pending && (
            <>
              <div className="am-sheet-backdrop" onClick={() => !busy && setPending(null)} />
              <section className="am-sheet" role="dialog" aria-modal="true" aria-labelledby="amo-mod-title" data-testid="moderation-sheet">
                <div className="am-sheet-head">
                  <h2 id="amo-mod-title">{MOD_ACTIONS[pending.action].verb}</h2>
                  <button type="button" className="am-icon-btn" onClick={() => setPending(null)} disabled={busy} aria-label="Close"><X size={20} /></button>
                </div>
                <div className="am-sheet-body">
                  <p className="am-muted"><strong>{pending.campaign.title}</strong> · {brandName(pending.campaign)}</p>
                  <p className="am-muted">{MOD_ACTIONS[pending.action].blurb}</p>
                  {pending.action !== 'delete' && (
                    <div className="am-field">
                      <label htmlFor="amo-mod-reason">Reason {MOD_ACTIONS[pending.action].destructive ? '(required)' : '(optional)'}</label>
                      <textarea id="amo-mod-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="This is written to the audit log and sent to the brand." />
                    </div>
                  )}
                </div>
                <div className="am-sheet-foot">
                  <button type="button" className="am-btn am-btn--secondary" onClick={() => setPending(null)} disabled={busy}>Cancel</button>
                  <button
                    type="button"
                    className={`am-btn ${MOD_ACTIONS[pending.action].destructive ? 'am-btn--danger' : 'am-btn--primary'}`}
                    onClick={runAction}
                    disabled={busy || (MOD_ACTIONS[pending.action].destructive && pending.action !== 'delete' && !reason.trim())}
                    data-testid="confirm-moderation"
                  >
                    {busy ? 'Working…' : MOD_ACTIONS[pending.action].label}
                  </button>
                </div>
              </section>
            </>
          )
  );

  const modal = () => (
    pending && (
        <div className="aac-modal-backdrop" onClick={() => !busy && setPending(null)}>
          <div className="aac-modal" onClick={(e) => e.stopPropagation()}>
            <div className="aac-modal-head">
              <h3>{MOD_ACTIONS[pending.action].verb}</h3>
              <button type="button" onClick={() => setPending(null)} disabled={busy} aria-label="Close"><X size={18} /></button>
            </div>
            <p className="aac-modal-name">{pending.campaign.title} · {brandName(pending.campaign)}</p>
            <p className="aac-modal-blurb">{MOD_ACTIONS[pending.action].blurb}</p>
            {pending.action !== 'delete' && (
              <label className="aac-modal-label">
                Reason {MOD_ACTIONS[pending.action].destructive ? '(required)' : '(optional)'}
                <textarea
                  className="aac-modal-input"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="This is written to the audit log and sent to the brand."
                />
              </label>
            )}
            <div className="aac-modal-actions">
              <button type="button" className="aac-modal-cancel" onClick={() => setPending(null)} disabled={busy}>Cancel</button>
              <button
                type="button"
                className={`aac-modal-go${MOD_ACTIONS[pending.action].destructive ? ' is-danger' : ''}`}
                onClick={runAction}
                /* A destructive action must carry a reason. Delete has no reason box -
                   it is logged with the campaign snapshot instead - so it is exempt. */
                disabled={busy || (MOD_ACTIONS[pending.action].destructive && pending.action !== 'delete' && !reason.trim())}
                data-testid="confirm-moderation"
              >
                {busy ? 'Working…' : MOD_ACTIONS[pending.action].label}
              </button>
            </div>
          </div>
        </div>
      )
  );

  const dialog = (
    <>
      {isPhone ? sheet() : modal()}
      <style>{`
        .aac-card-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; padding-top: 12px; border-top: 1px solid #eef1f8; }
        .aac-act { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 9px;
          border: 1.5px solid #d6dbff; background: #fff; color: #4452f0; font: inherit; font-size: 0.8rem; font-weight: 600; cursor: pointer; }
        .aac-act:hover { background: #eef0ff; }
        .aac-act.is-danger { border-color: #fecaca; color: #b91c1c; }
        .aac-act.is-danger:hover { background: #fef2f2; }

        .aac-modal-backdrop { position: fixed; inset: 0; z-index: 1400; background: rgba(7,7,78,0.42);
          display: flex; align-items: center; justify-content: center; padding: 20px; }
        .aac-modal { width: 100%; max-width: 460px; background: #fff; border-radius: 16px; padding: 22px;
          box-shadow: 0 24px 60px rgba(7,7,78,0.28); }
        .aac-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .aac-modal-head h3 { margin: 0; font-size: 1.05rem; color: #07074e; }
        .aac-modal-head button { border: 0; background: none; cursor: pointer; color: #64748b; padding: 0; }
        .aac-modal-name { margin: 6px 0 0; font-size: 0.86rem; font-weight: 600; color: #1a202c; }
        .aac-modal-blurb { margin: 10px 0 14px; font-size: 0.84rem; line-height: 1.55; color: #4a5568; }
        .aac-modal-label { display: block; font-size: 0.76rem; font-weight: 700; letter-spacing: 0.04em;
          text-transform: uppercase; color: #718096; }
        .aac-modal-input { width: 100%; margin-top: 6px; padding: 10px 12px; border: 1.5px solid #e2e8f0;
          border-radius: 10px; font: inherit; font-size: 0.88rem; resize: vertical; }
        .aac-modal-input:focus { outline: none; border-color: #5b6bff; box-shadow: 0 0 0 3px rgba(91,107,255,0.16); }
        .aac-modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
        .aac-modal-cancel { padding: 9px 16px; border-radius: 10px; border: 1.5px solid #e2e8f0; background: #fff;
          font: inherit; font-weight: 600; font-size: 0.86rem; cursor: pointer; }
        .aac-modal-go { padding: 9px 18px; border-radius: 10px; border: 0; background: #07074e; color: #fff;
          font: inherit; font-weight: 700; font-size: 0.86rem; cursor: pointer; }
        .aac-modal-go.is-danger { background: #b91c1c; }
        .aac-modal-go:disabled, .aac-modal-cancel:disabled { opacity: 0.55; cursor: not-allowed; }
      `}</style>
    </>
  );

  return { actionsFor, ask, dialog };
}

export function ModerationButtons({ campaign, mod }) {
  return mod.actionsFor(campaign).map((a) => {
    const Icon = ACTION_ICON[a];
    return (
      <button
        key={a}
        type="button"
        className={`aac-act${MOD_ACTIONS[a].destructive ? ' is-danger' : ''}`}
        onClick={(e) => { e.stopPropagation(); mod.ask(campaign, a); }}
        data-testid={`campaign-${a}-${campaign.id}`}
      >
        <Icon size={14} />
        {MOD_ACTIONS[a].label}
      </button>
    );
  });
}
