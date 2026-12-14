import { useCallback, useRef, useState, useEffect } from 'react';
import axios from 'axios';
import { useLiveEffect } from '../lib/liveUpdates';
import { selectedCreators } from './campaignCreators';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

// The campaign is the critical read. Deals and profile hydration must never keep
// the whole page behind its skeleton, or make one campaign load the entire account.
export default function useBrandCampaignDetail(id, requestedCreatorId, viewerId) {
  const scopeKey = `${viewerId || ''}:${id}`;
  const [scope, setScope] = useState(scopeKey);
  const [campaign, setCampaign] = useState(null);
  const [deals, setDeals] = useState([]);
  const [creators, setCreators] = useState([]);
  const [activeCreatorId, setActiveCreatorId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const generation = useRef(0);
  const selection = useRef(requestedCreatorId);
  selection.current = requestedCreatorId;

  const load = useCallback(async () => {
    const request = ++generation.current;
    const current = () => generation.current === request;
    try {
      const { data } = await axios.get(`${API}/campaigns/${encodeURIComponent(id)}`);
      if (!current()) return;
      const ids = selectedCreators(data).map(String);
      setCampaign(data);
      setLoadError('');
      // Seed creator cards from the campaign so names and switches are available
      // immediately; slower full profiles fill them in independently.
      setCreators(previous => ids.map(cid => {
        const hired = (data.hired_creators || []).find(c => String(c.id) === cid) || {};
        const bid = (data.bids || []).find(b => String(b.creator_id) === cid) || {};
        return { nickname: hired.name || bid.creator_name || bid.creator_nickname || 'Creator',
          profile_photo: bid.creator_photo || bid.profile_photo || bid.creator_profile_photo || hired.profile_photo,
          profile_photos: bid.creator_photos || bid.profile_photos || hired.profile_photos || [],
          creator_kyc_verified: bid.creator_kyc_verified,
          ...previous.find(c => String(c.id) === cid), id: cid };
      }));
      setActiveCreatorId(previous => ids.includes(selection.current) ? selection.current
        : ids.includes(previous) ? previous : ids[0] || null);
      setLoading(false);
      if (!ids.length) { setDeals([]); return; }

      await Promise.all([
        axios.get(`${API}/deals/business?campaign_id=${encodeURIComponent(id)}`)
          .then(({ data: rows }) => {
            if (current()) setDeals((Array.isArray(rows) ? rows : []).filter(d => String(d.campaign?.id) === String(id)));
          }).catch(() => {}),
        ...ids.map(cid => axios.get(`${API}/profile/${encodeURIComponent(cid)}`)
          .then(({ data: profile }) => {
            if (current()) setCreators(previous => previous.map(c => c.id === cid ? { ...c, ...profile, id: cid } : c));
          }).catch(() => {})),
      ]);
    } catch (error) {
      if (current()) setLoadError([403, 404].includes(error?.response?.status) ? 'notfound' : 'network');
    } finally {
      if (current()) setLoading(false);
    }
  }, [id, viewerId]);

  useEffect(() => {
    setScope(`${viewerId || ''}:${id}`);
    setCampaign(null);
    setDeals([]);
    setCreators([]);
    setActiveCreatorId(null);
    setLoadError('');
    setLoading(true);
  }, [id, viewerId]);

  useLiveEffect(() => {
    load();
    return () => { generation.current += 1; };
  }, [load]);

  const creatorKey = creators.map(c => c.id).join('\0');
  useEffect(() => {
    if (requestedCreatorId && creatorKey.split('\0').includes(requestedCreatorId)) setActiveCreatorId(requestedCreatorId);
  }, [requestedCreatorId, creatorKey]);

  const sameScope = scope === scopeKey;
  return { campaign: sameScope ? campaign : null, setCampaign, deals: sameScope ? deals : [],
    creators: sameScope ? creators : [], activeCreatorId: sameScope ? activeCreatorId : null, setActiveCreatorId,
    loading: !sameScope || loading, setLoading, loadError: sameScope ? loadError : '', load };
}
