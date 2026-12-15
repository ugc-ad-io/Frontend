import { useEffect, useState } from 'react';
import { selectedCreators } from '../utils/campaignCreators';
import CreatorProfileLink from './CreatorProfileLink';
import CreatorPhoto from './CreatorPhoto';
import CreatorVerifiedBadge from './CreatorVerifiedBadge';
import '../styles/campaign-creator-profiles.css';

export default function CampaignCreatorProfiles({ campaign }) {
  const ids = [...new Set(selectedCreators(campaign))];
  const identity = JSON.stringify(ids);
  const [offset, setOffset] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => { setOffset(0); }, [identity]);
  useEffect(() => {
    if (ids.length <= 3 || hovered || focused || paused) return;
    const timer = setInterval(() => setOffset(previous => (previous + 3) % ids.length), 4000);
    return () => clearInterval(timer);
  }, [identity, ids.length, hovered, focused, paused]);

  if (!ids.length) return null;
  const visible = Array.from({ length: Math.min(3, ids.length) }, (_, index) => ids[(offset + index) % ids.length]);
  return (
    <div className="campaign-creator-profiles" role="group" aria-label={`${ids.length} hired creators`}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}>
      {visible.map(id => {
        const bid = (campaign.bids || []).find(item => String(item.creator_id) === id) || {};
        const name = String(bid.creator_nickname || bid.creator_name || 'Creator').replace(/^@+/, '');
        const creator = { ...bid, id };
        return (
          <div className="campaign-creator-profiles__person" key={id}>
            <CreatorProfileLink creatorId={id} name={name} avatar>
              <span className="campaign-creator-profiles__avatar"><CreatorPhoto creator={creator} name={name} /></span>
            </CreatorProfileLink>
            <CreatorProfileLink creatorId={id} className="campaign-creator-profiles__name"><b>{name}</b></CreatorProfileLink>
            <CreatorVerifiedBadge creator={creator} />
          </div>
        );
      })}
      {ids.length > 3 && <button type="button" className="campaign-creator-profiles__toggle" aria-pressed={paused}
        onClick={event => { event.stopPropagation(); setPaused(value => !value); }}>
        {paused ? 'Resume rotation' : 'Pause rotation'}
      </button>}
    </div>
  );
}
