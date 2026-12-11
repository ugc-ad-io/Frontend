import { BadgeCheck } from 'lucide-react';
import '../styles/creator-verified.css';

export const isCreatorVerified = (creator) => Boolean(
  creator?.kyc_verified || creator?.creator_kyc_verified || creator?.profile?.kyc_verified
  || creator?.kyc_status === 'verified' || creator?.profile?.kyc_status === 'verified'
);

export default function CreatorVerifiedBadge({ creator, size = 16 }) {
  return isCreatorVerified(creator)
    ? <span className="creator-verified" title="Identity verified" aria-label="Identity verified"><BadgeCheck size={size} aria-hidden="true" /> <span>Verified</span></span>
    : null;
}
