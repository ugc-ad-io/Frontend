import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';

export default function CampaignResumeRequest({ campaign, app = false }) {
  const [sent, setSent] = useState(Boolean(campaign.resume_requested_at));
  const [busy, setBusy] = useState(false);
  if (campaign.status !== 'paused') return null;
  const request = async () => {
    setBusy(true);
    try {
      await axios.post(`${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api/campaigns/${campaign.id}/request-resume`);
      setSent(true);
      toast.success('Resume request sent to the team');
    } catch (e) { toast.error(e?.response?.data?.detail || 'Could not request resumption. Please try again.'); }
    finally { setBusy(false); }
  };
  return <div className={app ? 'ap-card' : 'bui-card bui-hold-notice'} role="status">
    <p><strong>Campaign on hold.</strong> {campaign.pause_reason || 'The team has temporarily paused this campaign.'}</p>
    <button type="button" className={app ? 'ap-btn' : 'bui-btn'} disabled={busy || sent} onClick={request}>{sent ? 'Resume requested' : busy ? 'Sending…' : 'Request resume'}</button>
  </div>;
}
