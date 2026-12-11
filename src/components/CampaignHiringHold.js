import { useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { canHoldHiring } from '../utils/campaignCreators';
import { apiErrorMessage } from '../utils/apiError';

export default function CampaignHiringHold({ campaign, onChanged, app = false, compact = false }) {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const held = campaign.hiring_on_hold === true;
  if (!canHoldHiring(campaign) && !(held && ['active', 'in_progress', 'work_submitted'].includes(campaign.status))) return null;
  const toggle = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const { data } = await axios.post(`${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api/campaigns/${campaign.id}/hiring-hold`, { on_hold: !held });
      onChanged?.({ ...campaign, hiring_on_hold: data.hiring_on_hold });
      toast.success(data.hiring_on_hold ? 'Brief on hold. Hired creators can keep working.' : 'Hiring resumed');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Could not update the hiring hold. Please try again.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const button = <button type="button" className={app ? 'ap-btn ap-btn--ghost' : 'bui-btn bui-btn--ghost'} disabled={busy} onClick={toggle}>
    {busy ? 'Saving…' : held ? 'Resume hiring' : 'Hold brief'}
  </button>;
  if (compact) return button;
  return <section className={app ? 'ap-card' : 'bui-card bui-hold-notice'} aria-label="Hiring controls">
    <p><strong>{held ? 'Brief on hold.' : 'Hiring controls.'}</strong> {held ? 'New bids, invitations and creator selection are paused.' : 'Put this brief on hold to pause new bids, invitations and creator selection.'} Hired creators can keep working, submitting files and receiving payments.</p>
    {button}
  </section>;
}
