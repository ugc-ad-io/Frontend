import { useLiveEffect } from '../lib/liveUpdates';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { X, MessageSquare, Star, Building2, Globe, MapPin, Briefcase, Instagram, Linkedin } from 'lucide-react';
import { brandName } from '../utils/displayName';
import ReviewModal from './ReviewModal';
import SafetyMenu from './SafetyMenu';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';
const API = `${BACKEND_URL}/api`;
const assetUrl = (u) => (!u ? '' : (/^https?:\/\//i.test(u) ? u : `${BACKEND_URL}/${String(u).replace(/^\//, '')}`));

const relTime = (ts) => {
  if (!ts) return '';
  const d = Math.floor((Date.now() - new Date(ts).getTime()) / 86400000);
  if (d < 1) return 'today';
  if (d < 7) return `${d}d ago`;
  if (d < 30) return `${Math.floor(d / 7)}w ago`;
  if (d < 365) return `${Math.floor(d / 30)}mo ago`;
  return `${Math.floor(d / 365)}y ago`;
};

function Stars({ n = 0, size = 14 }) {
  return (
    <span className="bpc-stars">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} fill={i <= Math.round(n) ? '#7387FF' : 'none'} color={i <= Math.round(n) ? '#7387FF' : '#C9C9E2'} />
      ))}
    </span>
  );
}

/**
 * Brand profile a CREATOR opens from the Messages view. Mirrors the creator
 * profile card's look (banner + avatar + stats + highlights + tabs) but shows
 * brand-relevant fields — brand name, RATING, category, industry, website.
 * Contact person / phone / email are intentionally NOT shown (anti-off-platform).
 */
export default function BrandProfileCard({ id, fallbackName, onClose, onMessage, canReview = false, reviewCampaignId, currentUserId }) {
  const [data, setData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('details');
  const [reviewOpen, setReviewOpen] = useState(false);

  const loadReviews = () => axios.get(`${API}/reviews/business/${id}`)
    .then((r) => Array.isArray(r.data) ? r.data : [])
    .catch(() => []);

  useLiveEffect(() => {
    let alive = true;
    setLoading(true);
    axios.get(`${API}/profile/${id}`)
      .then((r) => { if (alive) setData(r.data); })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false); });
    // Review list is a bonus — if the endpoint isn't live yet the aggregate rating
    // (from the profile doc) still renders, so swallow any error to an empty list.
    loadReviews().then((list) => { if (alive) setReviews(list); });
    return () => { alive = false; };
  }, [id]);

  // The creator can review this brand only after the deal is completed (canReview),
  // and only once per deal — hide the button if they've already reviewed this campaign.
  const alreadyReviewed = reviews.some(
    (r) => r.campaign_id === reviewCampaignId && r.reviewer_id === currentUserId
  );
  const showReviewButton = canReview && !!reviewCampaignId && !loading && !alreadyReviewed;

  const submitReview = async ({ rating, review }) => {
    try {
      await axios.post(`${API}/reviews`, { campaign_id: reviewCampaignId, business_id: id, rating, review });
      setReviewOpen(false);
      toast.success('Review submitted - thanks for the feedback!');
      setReviews(await loadReviews());
      setTab('reviews');
    } catch (e) {
      toast.error(e?.response?.data?.detail || 'Could not submit your review');
    }
  };

  const p = { ...(data || {}), ...(data?.profile || {}) };
  const name = (brandName(data) !== 'Brand' ? brandName(data) : (fallbackName || 'Brand')).replace(/^@/, '');
  const publicId = data?.public_business_id || String(id || '').slice(0, 12);
  const logo = assetUrl(p.logo || data?.profile_photo || p.profile_photo || '');
  const banner = assetUrl(data?.banner || p.banner || '');
  const website = p.website || p.website_url || '';
  const websiteHref = website ? (/^https?:\/\//i.test(website) ? website : `https://${website}`) : '';
  const socials = [['instagram', 'Instagram', Instagram], ['linkedin', 'LinkedIn', Linkedin]]
    .map(([key, label, Icon]) => ({ label, Icon, url: String(p.social_links?.[key] || '').trim() }))
    .filter(({ url }) => url)
    .map((x) => ({ ...x, href: /^https?:\/\//i.test(x.url) ? x.url : `https://${x.url}` }));
  const industry = p.industry_category || p.industry || '';
  const city = p.city || p.location || '';
  const country = p.country || '';
  const locationTxt = [city, country].filter(Boolean).join(', ');

  // Rating: prefer the review list we just fetched; fall back to the aggregate the
  // backend stamps on the brand doc when a creator reviews them.
  const listCount = reviews.length;
  const listAvg = listCount ? reviews.reduce((s, r) => s + (r.rating || 0), 0) / listCount : 0;
  const reviewCount = listCount || Number(data?.total_reviews || 0);
  const avgRating = listCount ? listAvg : Number(data?.average_rating || 0);
  const ratingTxt = reviewCount ? avgRating.toFixed(1) : 'New';

  const rows = [
    { Icon: Building2, label: 'Brand Name', value: name },
    industry ? { Icon: Briefcase, label: 'Industry', value: industry } : null,
    locationTxt ? { Icon: MapPin, label: 'Location', value: locationTxt } : null,
  ].filter(Boolean);

  return (
    <div className="bpc-ov" onClick={onClose}>
      <div className="bpc" onClick={(e) => e.stopPropagation()}>
        <div
          className="bpc-banner"
          style={banner ? { backgroundImage: `url(${banner})` } : undefined}
        >
          <span style={{ position: 'absolute', top: 14, right: 58, zIndex: 3 }}><SafetyMenu userId={id} name={fallbackName} /></span>
          <button type="button" className="bpc-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        <div className="bpc-phead">
          <div className="bpc-avatar-wrap">
            <span className="bpc-avatar-lg">
              {logo ? <img src={logo} alt="" /> : (name.charAt(0) || 'B').toUpperCase()}
            </span>
          </div>

          <div className="bpc-actions">
            {showReviewButton && (
              <button type="button" className="bpc-review" onClick={() => setReviewOpen(true)}><Star size={15} /> Review this brand</button>
            )}
            {canReview && alreadyReviewed && (
              <span className="bpc-reviewed"><Star size={14} fill="#7387FF" color="#7387FF" /> Reviewed</span>
            )}
            {onMessage && <button type="button" className="bpc-msg" onClick={onMessage}><MessageSquare size={16} /> Send Message</button>}
          </div>

          <h2 className="bpc-name">{name}</h2>
          <div className="bpc-id">
            ID: {publicId}{locationTxt ? ` · ${locationTxt}` : ''}
          </div>

          <div className="bpc-stats">
            <span className="bpc-stat-rating">
              <Star size={15} fill="#7387FF" color="#7387FF" />
              <strong className={reviewCount ? '' : 'is-unrated'}>{ratingTxt}</strong> rating
            </span>
            <span><strong>{reviewCount}</strong> review{reviewCount === 1 ? '' : 's'}</span>
            <span className="bpc-badge">Brand</span>
          </div>

          <div className="bpc-highlights">
            <div className="bpc-hl"><label>Rating</label><strong>{reviewCount ? `${avgRating.toFixed(1)} / 5` : 'Not rated yet'}</strong></div>
            <div className="bpc-hl">
              <label>Website</label>
              {websiteHref
                ? <a className="bpc-hl-link" href={websiteHref} target="_blank" rel="noreferrer"><Globe size={13} /> Visit</a>
                : <strong>-</strong>}
            </div>
            {socials.length > 0 && (
              <div className="bpc-hl">
                <label>Social media</label>
                <div className="bpc-hl-socials">
                  {socials.map(({ label, Icon, href }) => (
                    <a key={label} className="bpc-hl-link" href={href} target="_blank" rel="noopener noreferrer"><Icon size={13} /> {label}</a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bpc-tabs">
          <button type="button" className={tab === 'details' ? 'on' : ''} onClick={() => setTab('details')}>Details</button>
          <button type="button" className={tab === 'reviews' ? 'on' : ''} onClick={() => setTab('reviews')}>
            Reviews{reviewCount > 0 ? ` (${reviewCount})` : ''}
          </button>
        </div>

        <div className="bpc-body">
          {loading ? (
            <div className="bpc-empty">Loading brand profile…</div>
          ) : tab === 'details' ? (
            <section className="bpc-sec">
              <div className="bpc-grid">
                {rows.map(({ Icon, label, value }) => (
                  <div key={label} className="bpc-f">
                    <label><Icon size={13} /> {label}</label>
                    <span>{value}</span>
                  </div>
                ))}
                {/* Website intentionally omitted here — it's already shown as the
                    "Visit" link in the highlights strip above, so listing the raw
                    URL again in Details was a duplicate. */}
              </div>
            </section>
          ) : (
            <section className="bpc-sec">
              {reviewCount === 0 ? (
                <div className="bpc-rev-empty">
                  <Star size={26} color="#C9C9E2" />
                  <strong>No reviews yet</strong>
                  <span>Reviews from creators appear here once a deal is completed.</span>
                </div>
              ) : (
                <div className="bpc-reviews">
                  <div className="bpc-rev-head">
                    <h3>{reviewCount} Review{reviewCount > 1 ? 's' : ''}</h3>
                    <div className="bpc-rev-overall"><Stars n={avgRating} size={16} /> <b>{avgRating.toFixed(1)}</b></div>
                  </div>
                  {listCount > 0 && (
                    <div className="bpc-rev-list">
                      {reviews.map((rv, i) => {
                        const text = rv.review || rv.review_text || rv.comment || '';
                        return (
                          <div className="bpc-rev-card" key={rv.id || i}>
                            <div className="bpc-rev-who">
                              <span className="bpc-rev-ava">C</span>
                              <div>
                                <strong>Creator</strong>
                                <div className="bpc-rev-meta">
                                  <Stars n={rv.rating} size={13} /> <b>{(rv.rating || 0).toFixed(0)}</b>
                                  <span>· {relTime(rv.created_at)}</span>
                                </div>
                              </div>
                            </div>
                            {text && <p className="bpc-rev-text">{text}</p>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {reviewOpen && (
        <ReviewModal
          title="Rate this brand"
          subtitle={`How was working with ${name}?`}
          onSubmit={submitReview}
          onClose={() => setReviewOpen(false)}
        />
      )}

      <style>{`
        .bpc-ov{position:fixed;inset:0;background:rgba(7,7,78,.45);backdrop-filter:blur(3px);z-index:1400;display:flex;align-items:flex-start;justify-content:center;padding:24px 20px;overflow:auto;overscroll-behavior:contain}
        .bpc{position:relative;width:min(720px,100%);margin:auto;background:#fff;border-radius:20px;box-shadow:0 1px 2px rgba(7,7,78,.05),0 40px 80px -30px rgba(7,7,78,.6);overflow:hidden;font-family:'Inter',system-ui,sans-serif;color:#07074E}
        .bpc-banner{position:relative;height:150px;background:#ECEDFA;background-size:cover;background-position:center}
        .bpc-x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:1px solid #E2E2F0;background:#fff;color:#07074E;cursor:pointer;display:grid;place-items:center;z-index:2}
        .bpc-x:hover{background:#F3F3FF}
        .bpc-x:focus-visible,.bpc-msg:focus-visible,.bpc-review:focus-visible,.bpc-tabs button:focus-visible{outline:2px solid #7387FF;outline-offset:2px}
        .bpc-phead{position:relative;padding:0 28px 20px}
        .bpc-avatar-wrap{position:relative;width:96px;height:96px;margin-top:-48px}
        .bpc-avatar-lg{box-sizing:border-box;display:grid;place-items:center;width:96px;height:96px;border-radius:50%;border:4px solid #fff;overflow:hidden;background:#ECEDFA;color:#4E60E6;font-family:'Readex Pro','Plus Jakarta Sans',sans-serif;font-weight:500;font-size:34px}
        .bpc-avatar-lg img{width:100%;height:100%;object-fit:cover}
        .bpc-actions{position:absolute;right:28px;top:16px;display:flex;align-items:center;gap:10px}
        .bpc-msg{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;background:#07074E;color:#fff;border:0;border-radius:999px;padding:0 20px;font-weight:600;font-size:14px;cursor:pointer;font-family:inherit}
        .bpc-msg:hover{background:#12124f}
        .bpc-review{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;background:#fff;color:#07074E;border:1.5px solid #9f9fd1;border-radius:999px;padding:0 18px;font-weight:600;font-size:14px;cursor:pointer;font-family:inherit}
        .bpc-review:hover{background:#F3F3FF}
        .bpc-reviewed{display:inline-flex;align-items:center;gap:6px;height:32px;background:#ECEDFA;color:#4E60E6;border-radius:999px;padding:0 13px;font-weight:700;font-size:12.5px}
        .bpc-name{font-family:'Readex Pro','Plus Jakarta Sans',sans-serif;font-size:26px;font-weight:500;letter-spacing:-.02em;color:#07074E;margin:12px 0 2px}
        .bpc-id{color:#6E6E96;font-size:13.5px}
        .bpc-stats{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;margin-top:14px}
        .bpc-stats span{color:#6E6E96;font-size:13px;font-weight:500;display:inline-flex;align-items:center;gap:5px}
        .bpc-stats strong{color:#07074E;font-size:16px;font-weight:700}
        .bpc-stat-rating strong{margin:0 2px}
        .bpc-stat-rating strong.is-unrated{font-size:13px;font-weight:600}
        .bpc-badge{height:24px;padding:0 10px;border-radius:999px;background:#E6E8FF;color:#4E60E6!important;font-size:12px!important;font-weight:700!important}
        .bpc-highlights{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:12px;margin-top:18px;padding:14px 16px;border-radius:14px;background:#F3F3FF}
        .bpc-hl{min-width:0}
        .bpc-hl label{display:block;color:#6E6E96;font-size:11.5px;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
        .bpc-hl strong{display:block;color:#07074E;font-size:15px;font-weight:700;margin-top:3px;text-transform:capitalize;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .bpc-hl-link{display:inline-flex;align-items:center;gap:5px;margin-top:4px;color:#4E60E6;font-size:14.5px;font-weight:700;text-decoration:none}
        .bpc-hl-socials{display:flex;flex-wrap:wrap;gap:0 14px}
        .bpc-hl-link:hover{text-decoration:underline}
        .bpc-tabs{display:flex;gap:28px;border-bottom:1px solid #EDEDF6;margin-top:6px;padding:0 28px;background:#fff}
        .bpc-tabs button{background:none;border:none;padding:0;height:46px;font-size:15px;font-weight:500;color:#6E6E96;cursor:pointer;font-family:inherit;border-bottom:2px solid transparent;margin-bottom:-1px}
        .bpc-tabs button.on{color:#07074E;font-weight:700;border-bottom-color:#07074E}
        .bpc-body{padding:22px 28px 26px}
        .bpc-sec{padding-top:2px}
        .bpc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
        .bpc-f{display:flex;flex-direction:column;gap:5px;min-width:0}
        .bpc-f.wide{grid-column:1/-1}
        .bpc-f label{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;color:#6E6E96;text-transform:uppercase;letter-spacing:.04em}
        .bpc-f span{font-size:15px;color:#07074E;font-weight:600;overflow-wrap:anywhere;text-transform:capitalize}
        .bpc-link{font-size:15px;color:#4E60E6;font-weight:600;overflow-wrap:anywhere;text-decoration:none}
        .bpc-link:hover{text-decoration:underline}
        .bpc-empty{text-align:center;color:#6E6E96;padding:30px 0;font-size:14px}
        .bpc-stars{display:inline-flex;gap:2px;vertical-align:middle}
        .bpc-reviews{display:flex;flex-direction:column;gap:16px}
        .bpc-rev-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
        .bpc-rev-head h3{margin:0;font-family:'Readex Pro','Plus Jakarta Sans',sans-serif;font-size:19px;font-weight:500;color:#07074E}
        .bpc-rev-overall{display:inline-flex;align-items:center;gap:8px}
        .bpc-rev-overall b{font-size:16px;color:#07074E}
        .bpc-rev-list{display:flex;flex-direction:column;gap:12px;border-top:1px solid #EDEDF6;padding-top:16px}
        .bpc-rev-card{border:1px solid #E2E2F0;border-radius:16px;padding:14px 16px;background:#fff}
        .bpc-rev-who{display:flex;align-items:center;gap:10px}
        .bpc-rev-ava{width:38px;height:38px;border-radius:50%;flex:none;display:grid;place-items:center;background:#ECEDFA;color:#4E60E6;font-weight:700;font-size:15px}
        .bpc-rev-who strong{font-size:14.5px;color:#07074E}
        .bpc-rev-meta{display:flex;align-items:center;gap:6px;margin-top:4px;color:#6E6E96;font-size:12.5px}
        .bpc-rev-meta b{color:#07074E;font-size:13px}
        .bpc-rev-text{margin:10px 0 0;color:#07074E;font-size:14px;line-height:1.6}
        .bpc-rev-empty{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:34px 20px;border-radius:16px;background:#F3F3FF}
        .bpc-rev-empty strong{color:#07074E;font-size:15px;font-weight:700}
        .bpc-rev-empty span{color:#6E6E96;font-size:13.5px;max-width:320px}
        @media (max-width:640px){
          .bpc-ov{padding:12px 8px}
          .bpc-phead{padding:0 18px 18px}
          .bpc-tabs{padding:0 18px}
          .bpc-body{padding:20px 18px 24px}
          .bpc-actions{position:static;margin-top:12px}
          .bpc-actions .bpc-msg{flex:1}
          .bpc-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
          .bpc-f label{font-size:10px;line-height:1.25}
          .bpc-f span{font-size:13px;line-height:1.35}
        }
        @media (max-width:340px){.bpc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      `}</style>
    </div>
  );
}
