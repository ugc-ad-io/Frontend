import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ProfileCardTrigger from './ProfileCardTrigger';
import BrandProfileCard from './BrandProfileCard';

export const brandIdOf = (value) => value?.brand?.id || value?.business_id || value?.business?.id || value?.campaign?.business_id || value?.campaign?.business?.id;

export default function BrandProfileLink({ brandId, children, name = 'brand', avatar = false }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return <ProfileCardTrigger id={brandId} name={name} avatar={avatar} open={open} setOpen={setOpen}
    card={open && <BrandProfileCard id={brandId} fallbackName={name} onClose={() => setOpen(false)} onMessage={() => { setOpen(false); navigate(`/messages?conv=${encodeURIComponent(brandId)}`); }} />}>{children}</ProfileCardTrigger>;
}
