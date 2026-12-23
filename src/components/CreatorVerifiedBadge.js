import { BadgeCheck } from 'lucide-react';
import '../styles/creator-verified.css';

export const isCreatorVerified = (creator) => Boolean(
  creator?.kyc_verified || creator?.creator_kyc_verified || creator?.profile?.kyc_verified
  || creator?.kyc_status === 'verified' || creator?.profile?.kyc_status === 'verified'
);

// The backend only sends activity_tag on directory/bid payloads, so other callers are unaffected.
const ACTIVITY_LABEL = { super_active: 'Super active', active: 'Active' };

export default function CreatorVerifiedBadge({ creator, size = 16 }) {
  const verified = isCreatorVerified(creator);
  const activity = ACTIVITY_LABEL[creator?.activity_tag];
  if (!verified && !activity) return null;
  return (
    <>
      {verified && <span className="creator-verified" title="Identity verified" aria-label="Identity verified"><BadgeCheck size={size} aria-hidden="true" /> <span>Verified</span></span>}
      {activity && <span className={`creator-activity creator-activity--${creator.activity_tag}`} title={`${activity} on UGCad recently`}>{activity}</span>}
    </>
  );
}
