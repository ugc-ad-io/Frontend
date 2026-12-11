import { useEffect, useState } from 'react';
import axios from 'axios';
import CreatorVerifiedBadge from './CreatorVerifiedBadge';
import { resolveLevelKey } from '../utils/creatorLevel';
import '../styles/creator-chat-badges.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;
const LABELS = { new: 'New', verified: 'Verified Creator', l1: 'Level 1', l2: 'Level 2', elite: 'Elite' };

export default function CreatorChatBadges({ creator, userId }) {
  const [profile, setProfile] = useState(null);
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    axios.get(`${API}/profile/${userId}`).then(({ data }) => {
      if (active) setProfile({ id: userId, data });
    }).catch(() => {});
    return () => { active = false; };
  }, [userId]);
  const person = { ...creator, ...(profile && profile.id === userId ? profile.data : {}) };
  const level = person.level_key ?? person.level ?? person.profile?.level_key ?? person.profile?.level;
  const preferred = person.ugcad_approved || person.profile?.ugcad_approved;
  const tag = preferred ? 'UGCAD.IO Choice' : level != null ? LABELS[resolveLevelKey(level)] : 'Creator';
  return (
    <span className="creator-chat-badges">
      <CreatorVerifiedBadge creator={person} />
      {tag && <span className="creator-chat-tag">{tag}</span>}
    </span>
  );
}
