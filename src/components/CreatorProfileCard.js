import { Bookmark, Languages, Package, Send, MessageSquare, Star } from 'lucide-react';
import CreatorVerifiedBadge from './CreatorVerifiedBadge';
import PhotoOrInitial from './PhotoOrInitial';
import { creatorFirstName } from '../utils/displayName';
import '../styles/creator-profile-card.css';

const assetUrl = (value) => !value ? '' : /^https?:\/\//i.test(value) ? value : `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/${String(value).replace(/^\//, '')}`;

export default function CreatorProfileCard({ creator = {}, name, avatar, publicId, categories = [], languages = [], location, deliverables = 0, price = 'On request', delivery, rating, reviewCount = 0, saved, onSave, onBegin, onMessage, extra, loading = false, heading = 'h2' }) {
  const profile = creator?.profile || {};
  const display = name || creatorFirstName(creator);
  const banner = assetUrl(creator?.banner || profile.banner || creator?.cover_image || profile.cover_image || creator?.background_image || profile.background_image || profile.coverImage);
  const photo = avatar || assetUrl(creator?.profile_photo || creator?.profile_picture || profile.profile_photo || profile.profile_picture);
  const Heading = heading;
  return <section className="creator-profile-card" aria-label={`${display} profile`} aria-busy={loading}>
    <div className="cpc-banner">{banner && <img src={banner} alt="" />}</div>
    <div className="cpc-body">
      <span className="cpc-avatar"><PhotoOrInitial src={photo} initial={display.charAt(0).toUpperCase()} /></span>
      <div className="cpc-top">
        <div className="cpc-identity">
          <div className="cpc-name"><Heading>{loading ? 'Loading creator…' : display}</Heading><CreatorVerifiedBadge creator={creator} />
            {onSave && <button type="button" className="cpc-save" aria-pressed={saved} aria-label={saved ? 'Remove from saved creators' : 'Save creator'} onClick={onSave}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /></button>}
          </div>
          <p className="cpc-meta">{publicId && <span>ID: {publicId}</span>}{location && <span>{location}</span>}</p>
        </div>
        <div className="cpc-actions">
          {onBegin && <button type="button" disabled={loading} onClick={onBegin}><Send size={13} />Send a brief</button>}
          {onMessage && <button type="button" disabled={loading} onClick={onMessage}><MessageSquare size={13} />Send message</button>}
        </div>
      </div>
      <div className="cpc-stats">
        <span><Package size={14} />{deliverables} deliverables</span>
        <span><Languages size={14} />{languages.length} {languages.length === 1 ? 'language' : 'languages'}</span>
        {rating > 0 && reviewCount > 0 && <span><Star size={13} fill="currentColor" />{Number(rating).toFixed(1)} ({reviewCount})</span>}
        {extra}
      </div>
      <div className="cpc-facts">
        <div className="cpc-categories"><small>Categories</small><b>{categories.filter(Boolean).join(', ') || 'UGC'}</b></div>
        <div><small>Price / video</small><b>{price}</b></div>
        <div><small>Delivery</small><b>{delivery || 'On request'}</b></div>
      </div>
    </div>
  </section>;
}
