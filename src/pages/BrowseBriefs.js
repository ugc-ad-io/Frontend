import { bidDetailsError } from '../utils/bidValidation';
import { useLiveEffect } from '../lib/liveUpdates';
import useAutoSearch, { takeSearchFocus } from '../utils/useAutoSearch';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../App';
import axios from 'axios';
import { toast } from 'sonner';
import { Search, ChevronDown, X, CheckCircle2 } from 'lucide-react';
import CreatorTopNavLayout from '../components/CreatorTopNavLayout';
import CreatorPageHead from '../components/CreatorPageHead';
import EmptyState from '../components/EmptyState';
import BriefDetailDrawer from '../components/BriefDetailDrawer';
import BriefCard, { BriefCardSkeleton } from '../components/BriefCard';
import BriefApplyForm from '../components/BriefApplyForm';
import BriefInvites, { isInviteDeal } from '../components/BriefInvites';
import { BriefLogo, inr } from '../components/briefUi';
import { MyBidsContent } from './MyBidsPage';
import normalizeBrief from '../utils/normalizeBrief';
import { isOpenForBids, isSelectedCreator, needsEditSplit } from '../utils/campaignCreators';
import { EMPTY_SPLIT, splitPayload } from '../components/SplitBidFields';
import { useBidGate } from '../components/BidGate';
import { toggleSavedBrief, getSavedIds, hydrateSavedFromServer } from '../utils/savedBriefs';
import { maxCampaignBid, bidOverBudgetMessage } from '../utils/bidBudget';
import { apiErrorMessage } from '../utils/apiError';
import { briefCategory, filterBriefs } from '../utils/briefFilters';
import { getSavedBriefs } from '../utils/savedBriefs';
import '../styles/creator-ui-briefs.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';
const API = `${BACKEND_URL}/api`;

const CATEGORIES = ['All Categories', 'Beauty', 'Fashion', 'Tech', 'Fitness', 'Food', 'Lifestyle', 'Travel', 'Home', 'Gaming', 'Kids'];
const PAGE = 8;

// A filter shown as a pill: "Label  Value ▾" (a native <select> underneath, so it works on touch).
function Chip({ label, value, display, active, onChange, children }) {
  return (
    <label className={`cui-b-chip${active ? ' is-on' : ''}`}>
      <span>{label}</span>
      <strong>{display}</strong>
      <select aria-label={label} value={value} onChange={onChange}>{children}</select>
      <ChevronDown size={14} />
    </label>
  );
}

export default function BrowseBriefs({ savedOnly = false }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const openId = searchParams.get('open');
  const searchQuery = searchParams.get('q') || '';
  const detailCache = useRef(new Map());
  // Tabs of the Find briefs page: all briefs / invites / applied (Saved has its own page).
  const tabParam = searchParams.get('tab');
  const tab = savedOnly ? 'saved' : ['applied', 'invites', 'saved'].includes(tabParam) ? tabParam : 'all';

  const [availableCampaigns, setAvailableCampaigns] = useState([]);
  const [myBids, setMyBids] = useState([]);
  const [deals, setDeals] = useState([]);
  const [appliedCount, setAppliedCount] = useState(null); // from /bids/my once the Applied tab has loaded
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [dealsError, setDealsError] = useState('');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [term, setTerm] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState('All Categories');
  const [sortBy, setSortBy] = useState('newest');
  const [budgetFilter, setBudgetFilter] = useState('any');
  const [deliveryFilter, setDeliveryFilter] = useState('any');
  const [visible, setVisible] = useState(PAGE);
  const [openBrief, setOpenBrief] = useState(null); // brief object shown in the detail view
  const [viewBid, setViewBid] = useState(null); // existing bid shown without leaving this page
  const [savedIds, setSavedIds] = useState(() => getSavedIds()); // ids of saved briefs
  const [savedBriefs, setSavedBriefs] = useState(() => getSavedBriefs());
  // Bid form — opened straight from the detail so no redirect to another page.
  const [bidBrief, setBidBrief] = useState(null);   // brief being bid on
  const [bidAmount, setBidAmount] = useState('');
  const [split, setSplit] = useState(EMPTY_SPLIT);
  const [deliveryDays, setDeliveryDays] = useState('');
  const [proposal, setProposal] = useState('');
  const [submittingBid, setSubmittingBid] = useState(false);
  // Profile-complete check + the platform-fee pop-up, both before the bid form opens.
  const bidGate = useBidGate(user);

  const openBidForm = (b) => {
    setBidAmount(''); setSplit(EMPTY_SPLIT); setDeliveryDays(''); setProposal('');
    setBidBrief(b);
  };

  const handleSubmitBid = async (e) => {
    e.preventDefault();
    const detailsError = bidDetailsError(deliveryDays, proposal);
    if (detailsError) { toast.error(detailsError); return; }
    const maximum = maxCampaignBid(bidBrief);
    if (maximum && Number(bidAmount) > maximum) {
      toast.error(bidOverBudgetMessage(maximum));
      return;
    }
    setSubmittingBid(true);
    try {
      await axios.post(`${API}/campaigns/${bidBrief.id}/bid`, {
        campaign_id: bidBrief.id,
        amount: parseFloat(bidAmount),
        ...(needsEditSplit(bidBrief.campaign || bidBrief) ? splitPayload(split) : {}),
        proposal,
        estimated_delivery_days: parseInt(deliveryDays, 10),
      });
      toast.success('Bid submitted successfully!');
      closeDetail();
      fetchData();
    } catch (error) {
      toast.error(error?.response ? apiErrorMessage(error, 'Failed to submit bid') : "You're offline. Check your connection and try again.");
    } finally {
      setSubmittingBid(false);
    }
  };

  useLiveEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 60000); // live updates push changes; this is only a safety net
    return () => clearInterval(interval);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the bookmark state in sync if saves change here or on the Saved page.
  useLiveEffect(() => {
    const sync = () => { setSavedIds(getSavedIds()); setSavedBriefs(getSavedBriefs()); };
    window.addEventListener('ugc-saved-changed', sync);
    // The local saved list is not tied to a login: reconcile it with this creator's server list once,
    // so the "Saved" count never shows another account's leftovers.
    hydrateSavedFromServer().then(sync).catch(() => {});
    return () => window.removeEventListener('ugc-saved-changed', sync);
  }, []);

  // Keep the search box in sync when arriving from the top-nav search (?q=...)
  useEffect(() => {
    setSearch(searchQuery);
    setTerm(searchQuery);
    setVisible(PAGE);
  }, [searchQuery]);

  // The search box works as you type (no Enter needed) and is shared by all four tabs.
  const searchBoxRef = useRef(null);
  useEffect(() => { takeSearchFocus(searchBoxRef.current); }, []);
  useAutoSearch(term, searchParams.get('q'), (v) => {
    const next = new URLSearchParams(searchParams);
    if (v) next.set('q', v); else next.delete('q');
    setSearchParams(next, { replace: true });
  });

  const fetchData = async () => {
    try {
      const res = await axios.get(`${API}/campaigns?t=${Date.now()}`);
      const all = res.data;
      // Stay listed while the brief still has creator slots open — hiding it on the
      // first hire meant a 5-creator brief could only ever fill one slot.
      // ...but not to a creator already hired on it (same rule as the creator dashboard).
      setAvailableCampaigns(all.filter((c) => isOpenForBids(c) && !isSelectedCreator(c, user?.id)));
      setMyBids(all.filter((c) => c.bids?.some((b) => b.creator_id === user?.id)));
      setLoadError('');
    } catch (err) {
      // Polled every 60s: keep the last good list, only show the error when there is nothing to show.
      setLoadError(err?.response ? 'Could not load campaigns.' : "You're offline. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
    // Invites (direct bookings / custom prices) come from the same deals list the My Deals hub uses.
    try {
      const r = await axios.get(`${API}/deals/my?summary=true`);
      setDeals(Array.isArray(r.data) ? r.data : (r.data?.deals || []));
      setDealsError('');
    } catch (err) {
      setDealsError(err?.response ? 'Could not load your invites.' : "You're offline. Check your connection and try again.");
    }
  };

  const briefs = useMemo(
    () => availableCampaigns.map((c, i) => normalizeBrief(c, i, myBids)),
    [availableCampaigns, myBids]
  );
  const invites = useMemo(() => deals.filter(isInviteDeal), [deals]);
  const searchQ = search.trim().toLowerCase();
  const invitesShown = useMemo(() => (searchQ ? invites.filter((d) => {
    const c = d.campaign || {};
    const brand = d?.brand?.name || c.brand_name || c.business_name || c.business_nickname || '';
    return `${c.title || ''} ${brand} ${c.description || ''}`.toLowerCase().includes(searchQ);
  }) : invites), [invites, searchQ]);

  const closeDetail = () => {
    if (openId) {
      const next = new URLSearchParams(searchParams);
      next.delete('open');
      const listQuery = next.toString();
      const listUrl = `${location.pathname}${listQuery ? `?${listQuery}` : ''}`;
      if (location.state?.briefListUrl === listUrl && window.history.state?.idx > 0) {
        navigate(-1);
        return;
      }
      // A shared detail URL may have no list entry behind it.
      setSearchParams(next, { replace: true });
    } else {
      setBidBrief(null);
      setOpenBrief(null);
    }
  };

  const savedNormalized = useMemo(() => savedBriefs.map((b) => briefs.find((x) => String(x.id) === String(b.id)) || (b.brand ? b : normalizeBrief(b))), [briefs, savedBriefs]);
  useEffect(() => { setBidBrief(null); }, [openId]);
  // The URL drives the detail view, so browser Back/Forward and swipe-back
  // open and close the same view as the on-page arrow, without skipping the list.
  useEffect(() => {
    if (!openId) { setOpenBrief(null); return undefined; }
    const listed = briefs.find((b) => String(b.id) === openId)
      || savedNormalized.find((b) => String(b.id) === openId);
    const brief = listed?.campaign ? listed : detailCache.current.get(openId);
    if (brief?.campaign) {
      detailCache.current.set(openId, brief);
      setOpenBrief(brief);
      return undefined;
    }
    let cancelled = false;
    setOpenBrief(null);
    axios.get(`${API}/campaigns/${encodeURIComponent(openId)}`).then(({ data }) => {
      if (cancelled) return;
      const loaded = normalizeBrief(data, 0, data.bids?.some((bid) => bid.creator_id === user?.id) ? [data] : []);
      detailCache.current.set(openId, loaded);
      setOpenBrief(loaded);
    }).catch(() => { if (!cancelled) toast.error('Could not load this brief. Please try again.'); });
    return () => { cancelled = true; };
  }, [openId, briefs, savedNormalized, user?.id]);
  const source = tab === 'saved' ? savedNormalized : briefs;
  const categories = [...new Set([...CATEGORIES, ...briefs.map(briefCategory), ...savedNormalized.map(briefCategory)].filter(Boolean))];
  const filtered = useMemo(() => filterBriefs(source, { search, category, budget: budgetFilter, deadline: deliveryFilter, sort: sortBy }), [source, search, category, sortBy, budgetFilter, deliveryFilter]);

  const shown = filtered.slice(0, visible);
  const filtersOn = category !== 'All Categories' || budgetFilter !== 'any' || deliveryFilter !== 'any';

  const setTab = (key) => {
    if (key === tab) return;
    if (savedOnly) { navigate(`/browse-briefs?${new URLSearchParams({ ...(search.trim() ? { q: search.trim() } : {}), ...(key === 'all' ? {} : { tab: key }) })}`); return; }
    const next = new URLSearchParams(searchParams);
    if (key === 'all') next.delete('tab'); else next.set('tab', key);
    setSearchParams(next);
  };
  const runSearch = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (term.trim()) next.set('q', term.trim()); else next.delete('q');
    setSearchParams(next, { replace: true });
  };
  const clearSearch = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('q');
    setSearchParams(next, { replace: true });
  };
  const clearAll = () => { setCategory('All Categories'); setBudgetFilter('any'); setDeliveryFilter('any'); if (search) clearSearch(); setVisible(PAGE); };
  const changeFilter = (setter) => (e) => { setter(e.target.value); setVisible(PAGE); };

  const subtitle = {
    all: loading ? '' : `${availableCampaigns.length} open ${availableCampaigns.length === 1 ? 'brief' : 'briefs'}${invites.length ? ` · ${invites.length} ${invites.length === 1 ? 'brand' : 'brands'} invited you directly` : ''}`,
    applied: `${appliedCount ?? myBids.length} applied · track every application here.`,
    invites: invites.length ? `${invites.length} ${invites.length === 1 ? 'brand' : 'brands'} invited you directly — price already set.` : 'Direct invites from brands show up here.',
    saved: `${savedIds.size} saved briefs`,
  }[tab];

  const TABS = [
    { key: 'all', label: 'All briefs', count: loading ? null : availableCampaigns.length },
    { key: 'invites', label: 'Invites', count: invites.length },
    { key: 'saved', label: 'Saved', count: savedIds.size },
    { key: 'applied', label: 'Applied', count: appliedCount ?? myBids.length },
  ];

  const toggleSave = (b) => { const s = toggleSavedBrief(b); toast.success(s ? 'Saved to your list' : 'Removed from saved'); };
  const openCard = (b) => {
    if (!b.id) return toast.error('This brief is unavailable');
    if (String(b.id) === openId) return;
    if (b.campaign) detailCache.current.set(String(b.id), b);
    const next = new URLSearchParams(searchParams);
    next.set('open', b.id);
    const listQuery = searchParams.toString();
    const briefListUrl = `${location.pathname}${listQuery ? `?${listQuery}` : ''}`;
    setSearchParams(next, { state: { ...(location.state || {}), briefListUrl } });
  };

  return (
    <CreatorTopNavLayout notifications={0}>
      <CreatorPageHead title="Find briefs" subtitle={subtitle} hideSearch />

      {(
        <div className="cui-b-filters">
          <form className="cui-b-searchrow" role="search" onSubmit={runSearch}>
            <label className="cui-b-search">
              <Search size={18} />
              <input ref={searchBoxRef} type="search" aria-label="Search briefs" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by product, brand or idea — e.g. “serum”, “unboxing”" />
            </label>
            <button type="submit" className="cui-b-searchbtn">Search</button>
          </form>
          {['all', 'saved'].includes(tab) && (<div className="cui-b-chips">
            <Chip label="Category" value={category} display={category === 'All Categories' ? 'All' : category} active={category !== 'All Categories'} onChange={changeFilter(setCategory)}>
              {categories.map((c) => <option key={c} value={c}>{c === 'All Categories' ? 'All' : c}</option>)}
            </Chip>
            <Chip label="Pay" value={budgetFilter} display={{ any: 'Any', '0-2000': 'Under ₹2k', '2000-5000': '₹2k–5k', '5000-10000': '₹5k–10k', '10000+': '₹10k+' }[budgetFilter]} active={budgetFilter !== 'any'} onChange={changeFilter(setBudgetFilter)}>
              <option value="any">Any</option>
              <option value="0-2000">Under ₹2,000</option>
              <option value="2000-5000">₹2,000 – ₹5,000</option>
              <option value="5000-10000">₹5,000 – ₹10,000</option>
              <option value="10000+">₹10,000+</option>
            </Chip>
            <Chip label="Deadline" value={deliveryFilter} display={{ any: 'Any', 3: '≤ 3 days', 5: '≤ 5 days', 7: '≤ 7 days', '7+': '7+ days' }[deliveryFilter]} active={deliveryFilter !== 'any'} onChange={changeFilter(setDeliveryFilter)}>
              <option value="any">Any</option>
              <option value="3">Within 3 days</option>
              <option value="5">Within 5 days</option>
              <option value="7">Within 7 days</option>
              <option value="7+">More than 7 days</option>
            </Chip>
            {(filtersOn || search) && <button type="button" className="cui-b-clear" onClick={clearAll}>Clear all</button>}
          </div>)}
        </div>
      )}

      <div className="cui-b-tabrow">
        <div className="cui-b-tabs" role="tablist" aria-label="Find briefs">
          {TABS.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`cui-b-tab${tab === t.key ? ' is-on' : ''}`} onClick={() => setTab(t.key)}>
              {t.label}{t.count != null && <i>{t.count}</i>}
            </button>
          ))}
        </div>
        {['all', 'saved'].includes(tab) && (
          <label className="cui-b-sort">Sort:
            <select aria-label="Sort briefs" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="newest">Newest</option>
              <option value="recommended">Best match</option>
              <option value="highest">Highest pay</option>
            </select>
          </label>
        )}
      </div>

      {tab === 'applied' && <MyBidsContent onCount={setAppliedCount} query={search} />}
      {tab === 'invites' && (invites.length && searchQ && !invitesShown.length ? (
        <EmptyState title="No invites match your search" message={`Nothing in your invites matches “${search.trim()}”.`} action={{ label: 'Clear search', onClick: clearSearch }} />
      ) : (
        <BriefInvites invites={invitesShown} loading={loading && !deals.length && !dealsError} error={dealsError} onRetry={fetchData} />
      ))}

      {['all', 'saved'].includes(tab) && (
        <>
          {search.trim() && (
            <div className="cui-b-note">
              Showing results for <strong>“{search.trim()}”</strong>
              <span>· {filtered.length} match{filtered.length === 1 ? '' : 'es'}</span>
            </div>
          )}

          {shown.length ? (
            <div className="cui-b-grid">
              {shown.map((b) => (
                <BriefCard key={b.id} brief={b} saved={savedIds.has(String(b.id))} onOpen={openCard} onToggleSave={toggleSave} />
              ))}
            </div>
          ) : loading ? (
            <div className="cui-b-grid">
              {Array.from({ length: 6 }).map((_, i) => <BriefCardSkeleton key={i} />)}
            </div>
          ) : loadError && tab !== 'saved' ? (
            <EmptyState title="Could not load campaigns" message={loadError} action={{ label: 'Retry', onClick: () => { setLoading(true); fetchData(); } }} />
          ) : (
            <EmptyState title={tab === 'saved' && !savedNormalized.length ? 'No saved briefs yet' : 'No briefs match'} message={tab === 'saved' && !savedNormalized.length ? 'Save a brief to find it here later.' : 'No briefs match your search or filters. Try a different category or deadline.'} />
          )}

          {visible < filtered.length && (
            <div className="cui-b-more">
              <button type="button" onClick={() => setVisible((v) => v + PAGE)}>Show {Math.min(PAGE, filtered.length - visible)} more briefs</button>
            </div>
          )}
        </>
      )}

      <BriefDetailDrawer
        brief={openBrief}
        onClose={closeDetail}
        applyPanel={bidBrief && openBrief && String(bidBrief.id) === String(openBrief.id) ? (
          <BriefApplyForm
            brief={bidBrief}
            split={split} setSplit={setSplit}
            bidAmount={bidAmount} setBidAmount={setBidAmount}
            deliveryDays={deliveryDays} setDeliveryDays={setDeliveryDays}
            proposal={proposal} setProposal={setProposal}
            submitting={submittingBid}
            onSubmit={handleSubmitBid}
            onCancel={() => setBidBrief(null)}
            percent={bidGate.percent}
          />
        ) : null}
        onBid={async (b) => {
          if (b.hasBid) {
            closeDetail();
            setViewBid(b);
            return;
          }
          // An incomplete profile can't bid: list what's missing instead of opening the form.
          if (!(await bidGate.ensureProfile())) return;
          // KYC gate: unverified creators can't bid — nudge them to verify first.
          if (user?.kyc?.status !== 'verified' && !user?.kyc_verified) {
            toast.error('Verify your KYC before submitting a bid.');
            return navigate('/kyc');
          }
          bidGate.showFee(() => openBidForm(b));
        }}
      />

      {viewBid && (() => {
        const campaign = viewBid.campaign || {};
        const bid = (campaign.bids || []).find((item) => String(item.creator_id) === String(user?.id)) || {};
        const status = String(bid.status || 'pending').replace(/_/g, ' ');
        return (
          <div className="cui-b-sheet-bg" onClick={() => setViewBid(null)}>
            <aside className="cui-b-sheet" role="dialog" aria-modal="true" aria-label="Your bid" onClick={(e) => e.stopPropagation()}>
              <div className="cui-b-sheet-head">
                <BriefLogo name={viewBid.brand} src={viewBid.logo} />
                <div>
                  <strong>{viewBid.title || 'Campaign'}</strong>
                  <small>{viewBid.brand || 'Brand'}</small>
                </div>
                <button type="button" className="cui-b-x" aria-label="Close" onClick={() => setViewBid(null)}><X size={20} /></button>
              </div>
              <div className="cui-b-sheet-body">
                <div className="cui-b-metas"><span className="cui-b-badge ok"><CheckCircle2 size={14} /> Bid already submitted</span></div>
                <div className="cui-b-stats">
                  <div><small>Your bid</small><b>{inr(bid.amount)}</b></div>
                  <div><small>Estimated delivery</small><b>{bid.estimated_delivery_days || '-'} days</b></div>
                  <div><small>Status</small><b style={{ textTransform: 'capitalize' }}>{status}</b></div>
                </div>
                <div className="cui-b-sec">
                  <h4>Your proposal</h4>
                  <p className="cui-b-text">{bid.proposal || 'No proposal added.'}</p>
                </div>
              </div>
              <div className="cui-b-sheet-foot">
                <button type="button" className="cui-b-pill-btn is-ghost" onClick={() => setViewBid(null)}>Close</button>
              </div>
            </aside>
          </div>
        );
      })()}
      {bidGate.ui}
    </CreatorTopNavLayout>
  );
}
