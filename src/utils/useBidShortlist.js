import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

export default function useBidShortlist(campaign, onSaved) {
  const [ids, setIds] = useState(() => new Set(campaign.shortlisted_bid_ids || []));
  const busy = useRef(false);
  const persisted = JSON.stringify(campaign.shortlisted_bid_ids || []);
  useEffect(() => { if (!busy.current) setIds(new Set(JSON.parse(persisted))); }, [campaign.id, persisted]);
  const toggle = async (id) => {
    if (busy.current) return;
    busy.current = true;
    const previous = ids;
    const next = new Set(ids);
    const selected = !next.has(id);
    if (selected) next.add(id); else next.delete(id);
    setIds(next);
    try {
      await axios.post(`${API}/campaigns/${campaign.id}/bids/${encodeURIComponent(id)}/shortlist`, { shortlisted: selected });
      // Keep the owner's campaign data current so remounting this board restores
      // the saved selection, even before the next campaigns fetch.
      onSaved?.(campaign.id, [...next]);
    } catch {
      setIds(previous);
      toast.error('Could not save your shortlist. Please try again.');
    } finally { busy.current = false; }
  };
  return [ids, toggle];
}
