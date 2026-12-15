import { useNavigate } from 'react-router-dom';
import { lazy, Suspense, useState } from 'react';
import ProfileCardTrigger from './ProfileCardTrigger';
const CreatorProfileContent = lazy(() => import('./CreatorProfileModal').then(module => ({ default: module.CreatorProfileContent })));

/** Open the same creator profile card from names and photos. */
export default function CreatorProfileLink({ creatorId, children, name = 'creator', avatar = false, className = '' }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return <ProfileCardTrigger id={creatorId} name={name} avatar={avatar} className={className}
    href={creatorId ? `/dashboard/business/creator/${encodeURIComponent(creatorId)}` : undefined}
    open={open} setOpen={setOpen}
    card={open && <Suspense fallback={<div className="ugc-profile-loading" role="status">Loading profile...</div>}><CreatorProfileContent id={creatorId} fallbackName={name} onClose={() => setOpen(false)} onMessage={() => { setOpen(false); navigate(`/messages?conv=${encodeURIComponent(creatorId)}`); }} /></Suspense>}>
    {children}
  </ProfileCardTrigger>;
}
