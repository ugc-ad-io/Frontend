import CreatorProfileLink from '../../../components/CreatorProfileLink';
import CampaignHiringHold from '../../../components/CampaignHiringHold';
import { useState, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { Search, Trash2, Megaphone, X, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../../../App';
import CreatorVerifiedBadge from '../../../components/CreatorVerifiedBadge';
import { useLiveEffect } from '../../../lib/liveUpdates';
import { ownsCampaign } from '../../../utils/brandWorkspace';
import { selectedCreators, isCampaignOnHold } from '../../../utils/campaignCreators';
import { apiErrorMessage } from '../../../utils/apiError';
import { campaignStage, campaignPill, campaignCta, budgetText } from '../../../utils/campaignStage';
import withBrandGate from '../../brandkit/withBrandGate';
import AppShell from '../../shell/AppShell';
import BottomSheet from '../../shell/BottomSheet';
import { afterSheetClosed } from '../../shell/useAppBack';
import { API, ROUTES, fmtDay, campaignThumb, Thumb, Avatar, StageBar, SkelCards, ErrorState, OfflineStrip } from './campaignKit';

// Status tabs (same as the website). The first six always show; the rest only when something sits in them.
const TABS = [
  { key: 'all', label: 'All', match: () => true, always: true },
  { key: 'choosing', label: 'Choosing creator', match: (c) => c.status === 'active' && !isCampaignOnHold(c) && !selectedCreators(c).length, always: true },
  { key: 'progress', label: 'In progress', match: (c) => ['in_progress', 'awaiting_brand_confirmation'].includes(c.status) || (c.status === 'active' && selectedCreators(c).length > 0), always: true },
  { key: 'delivered', label: 'Delivered', match: (c) => c.status === 'work_submitted', always: true },
  { key: 'completed', label: 'Completed', match: (c) => c.status === 'completed', always: true },
  { key: 'drafts', label: 'Drafts', match: (c) => c.status === 'draft', always: true },
  { key: 'pending', label: 'Pending approval', match: (c) => c.status === 'pending_approval' },
  { key: 'hold', label: 'On hold', match: isCampaignOnHold },
  { key: 'rejected', label: 'Rejected', match: (c) => c.status === 'rejected' },
];

// The hired creator's name/photo ride on their bid.
function hiredCreator(c) {
  const ids = selectedCreators(c).map(String);
  if (!ids.length) return null;
  const bid = (c.bids || []).find((b) => ids.includes(String(b.creator_id))) || {};
  const first = String(bid.creator_nickname || bid.creator_name || 'Creator').replace(/^@+/, '');
  return { ...bid, id: ids[0], creator_kyc_verified: bid.creator_kyc_verified, name: ids.length > 1 ? `${first} +${ids.length - 1}` : first };
}

function dueText(c) {
  if (isCampaignOnHold(c) && !selectedCreators(c).length) return 'Hiring on hold';
  if (c.status === 'completed') return `Completed ${fmtDay(c.completed_at || c.updated_at)}`;
  if (c.status === 'work_submitted') return `Delivered ${fmtDay(c.submitted_at || c.updated_at)}`;
  if (c.status === 'draft') return 'Not published';
  if (c.status === 'pending_approval') return 'Awaiting approval';
  const d = c.due_date || c.deadline || c.delivery_date;
  if (c.status === 'active' && !selectedCreators(c).length) return d ? `Pick by ${fmtDay(d)}` : 'Open for bids';
  return d ? fmtDay(d) : '';
}

function Campaigns() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  // Non-empty when the last load FAILED, so a broken request never masquerades as an empty account.
  const [loadError, setLoadError] = useState('');
  const [params, setParams] = useSearchParams();
  const tab = params.get('status') || 'all';
  const setTab = (key) => setParams((p) => { const next = new URLSearchParams(p); next.set('status', key); return next; });
  const query = params.get('q') || '';
  const setQuery = value => setParams(p => { const next = new URLSearchParams(p); if (value) next.set('q', value); else next.delete('q'); return next; }, { replace: true });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState({ category: '', format: '', assignment: '' });
  const category = params.get('category') || '';
  const format = params.get('format') || '';
  const assignment = params.get('assignment') || '';
  const filterCount = [category, format, assignment].filter(Boolean).length;
  const openFilters = () => { setDraftFilters({ category, format, assignment }); setFiltersOpen(true); };
  const setFilter = (key, value) => setDraftFilters(previous => ({ ...previous, [key]: value }));
  const applyFilters = () => {
    setFiltersOpen(false);
    // The sheet owns a temporary history entry for Android Back. Update the
    // route after it is removed so closing the sheet retains the chosen filters.
    afterSheetClosed(() => setParams(p => {
      const next = new URLSearchParams(p);
      Object.entries(draftFilters).forEach(([key, value]) => { if (value) next.set(key, value); else next.delete(key); });
      return next;
    }, { replace: true }));
  };
  const clearFilters = () => setParams(p => {
    const next = new URLSearchParams(p);
    ['category', 'format', 'assignment'].forEach(key => next.delete(key));
    return next;
  }, { replace: true });
  const showAll = () => setParams(p => {
    const next = new URLSearchParams(p);
    ['category', 'format', 'assignment', 'q', 'status'].forEach(key => next.delete(key));
    return next;
  });
  const categories = useMemo(() => [...new Set(campaigns.map(c => c.product_category).filter(Boolean))].sort(), [campaigns]);
  const formats = useMemo(() => [...new Set(campaigns.map(c => c.video_format).filter(Boolean))].sort(), [campaigns]);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const load = useCallback(async () => {
    try {
      // include_drafts: GET /campaigns hides drafts by default.
      const res = await axios.get(`${API}/campaigns?include_drafts=true&t=${Date.now()}`);
      // Match the brand WORKSPACE, not user.id: a team member's campaigns carry the owner's id.
      setCampaigns((Array.isArray(res.data) ? res.data : []).filter((c) => ownsCampaign(user, c)));
      setLoadError('');
    } catch (err) {
      setLoadError(apiErrorMessage(err, 'Could not load your campaigns.'));
    } finally { setLoading(false); }
  }, [user?.id, user?.team_of]); // eslint-disable-line react-hooks/exhaustive-deps

  useLiveEffect(() => { load(); }, [load]);

  const openCampaign = (c) => {
    const cid = c.id || c._id;
    if (c.status === 'draft') navigate(`${ROUTES.post}?draft=${encodeURIComponent(cid)}`);
    else navigate(ROUTES.campaign(cid), { state: { campaignList: `${ROUTES.campaigns}?${params.toString()}` } });
  };

  const confirmDeleteDraft = async () => {
    const c = confirmDelete;
    if (!c || deletingId) return;
    const cid = c.id || c._id;
    setDeletingId(cid);
    try {
      await axios.delete(`${API}/campaigns/${cid}`);
      setCampaigns((prev) => prev.filter((x) => (x.id || x._id) !== cid));
      setConfirmDelete(null);
      toast.success('Draft deleted');
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not delete the draft. Please try again.'));
    } finally { setDeletingId(null); }
  };

  const counts = useMemo(() => {
    const o = {};
    TABS.forEach((t) => { o[t.key] = campaigns.filter(t.match).length; });
    return o;
  }, [campaigns]);
  const visibleTabs = TABS.filter((t) => t.always || counts[t.key] > 0 || tab === t.key);

  const rows = useMemo(() => {
    const t = TABS.find((x) => x.key === tab) || TABS[0];
    const q = query.trim().toLowerCase();
    return campaigns
      .filter(t.match)
      .filter((c) => !q || String(c.title || c.product_name || '').toLowerCase().includes(q))
      .filter(c => !category || c.product_category === category)
      .filter(c => !format || c.video_format === format)
      .filter(c => !assignment || (assignment === 'assigned' ? selectedCreators(c).length > 0 : selectedCreators(c).length === 0))
      .sort((a, b) => new Date(b.createdAt || b.created_at || 0) - new Date(a.createdAt || a.created_at || 0));
  }, [campaigns, tab, query, category, format, assignment]);

  const retry = () => { setLoading(true); load(); };

  return (
    <AppShell title="Campaigns">
      <div className="ap-cp-page">
        <OfflineStrip />
        <div className="ap-cp-toolbar">
        <label className="ap-cp-search">
          <Search size={18} aria-hidden="true" />
          <input type="search" placeholder="Search campaigns" aria-label="Search campaigns" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button>}
        </label>
        <button type="button" className={`ap-cp-filterbtn${filterCount ? ' is-on' : ''}`} aria-label={filterCount ? `Filters, ${filterCount} active` : 'Filters'} aria-haspopup="dialog" aria-expanded={filtersOpen} onClick={openFilters}>
          <SlidersHorizontal size={18} aria-hidden="true" /> Filters
          {filterCount > 0 && <span className="ap-cp-filtercount">{filterCount}</span>}
        </button>
        </div>

        <div className="ap-chips" role="tablist" aria-label="Campaign status">
          {visibleTabs.map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`ap-chip${tab === t.key ? ' is-on' : ''}`} onClick={() => setTab(t.key)}>
              {t.label}<span className="ap-cp-count">{counts[t.key] || 0}</span>
            </button>
          ))}
        </div>

        {loading ? (
          <SkelCards n={4} h={150} />
        ) : loadError ? (
          <ErrorState title={'Couldn’t load your campaigns'} message={loadError} onRetry={retry} />
        ) : rows.length === 0 ? (
          tab === 'all' && !query && !filterCount ? (
            <div className="ap-empty">
              <span className="ap-cp-emptyic"><Megaphone size={32} /></span>
              <h3>No campaigns yet</h3>
              <p>Post your first brief &mdash; creators usually start bidding within a day.</p>
              <button type="button" className="ap-btn ap-cp-lg ap-btn--block" onClick={() => navigate(ROUTES.post)}>Post a campaign</button>
            </div>
          ) : (
            <div className="ap-empty">
              <h3>Nothing here</h3>
              <p>{filterCount ? 'No campaigns match these filters.' : query ? 'No campaign matches your search.' : 'Campaigns will appear here once they reach this stage.'}</p>
              {filterCount > 0 && <button type="button" className="ap-btn ap-btn--ghost" onClick={clearFilters}>Clear filters</button>}
              {(query || tab !== 'all' || filterCount > 0) && <button type="button" className="ap-btn ap-btn--ghost" onClick={showAll}>Show all campaigns</button>}
            </div>
          )
        ) : (
          <div className="ap-cp-list">
            {rows.map((c) => {
              const cid = c.id || c._id;
              const hired = hiredCreator(c);
              const bids = (c.bids || []).length;
              // The script gate is not a delivery: the shared stage helper maps it to "Review", so name it properly here.
              const script = c.status === 'awaiting_brand_confirmation';
              const st = campaignStage(c);
              const pill = script ? { text: 'Script ready', tone: 'warn' } : campaignPill(c);
              const cta = { label: c.status === 'draft' ? 'Edit' : 'View', to: ROUTES.campaign(cid) };
              const title = c.title || c.product_name || 'Untitled campaign';
              const meta = [c.product_category, c.video_format].filter(Boolean).join(' · ');
              const ghost = c.status === 'completed' || c.status === 'draft';
              const due = dueText(c);
              const budget = budgetText(c);
              return (
                <article key={cid} className="ap-card ap-cp-camp">
                  <button type="button" className="ap-cp-camp-main" onClick={() => openCampaign(c)} aria-label={`Open ${title}`}>
                    <Thumb src={campaignThumb(c)} name={title} />
                    <span className="ap-cp-camp-t">
                      <b>{title}{isCampaignOnHold(c) ? ' (On hold)' : ''}</b>
                      <small>{meta || (due || ' ')}</small>
                    </span>
                    <span className={`ap-pill ap-cp-pill-abs${pill.tone && pill.tone !== 'info' ? ` ap-pill--${pill.tone}` : ''}`}>{pill.text}</span>
                  </button>

                  <div className="ap-cp-camp-meta">
                    {hired ? (
                      <span className="ap-cp-who"><CreatorProfileLink creatorId={hired.id} name={hired.name} avatar><Avatar creator={hired} name={hired.name} size={24} /></CreatorProfileLink><CreatorProfileLink creatorId={hired.id}><b>{hired.name}</b></CreatorProfileLink><CreatorVerifiedBadge creator={hired} /></span>
                    ) : (
                      <b className="ap-cp-accent">{bids ? `${bids} bid${bids === 1 ? '' : 's'} waiting` : 'No bids yet'}</b>
                    )}
                    {due && <span>{due}</span>}
                    {budget && <span className="ap-cp-strong">{budget}</span>}
                  </div>

                  <StageBar idx={st.shownIdx} stages={st.labels} completed={c.status === 'completed'} label={`Progress for ${title}`} />

                  <div className="ap-cp-camp-act">
                    {c.hiring_on_hold && <CampaignHiringHold campaign={c} compact app onChanged={updated => setCampaigns(previous => previous.map(item => item.id === updated.id ? updated : item))} />}
                    {['draft', 'rejected'].includes(c.status) && (
                      <button type="button" className="ap-cp-iconbtn" aria-label={`Delete ${title}`} disabled={deletingId === cid} onClick={() => setConfirmDelete(c)}><Trash2 size={18} /></button>
                    )}
                    <button type="button" className={`ap-btn ap-btn--sm${ghost ? ' ap-btn--ghost' : ''}`} onClick={() => openCampaign(c)}>{cta.label}</button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <BottomSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filter campaigns"
        footer={(
          <>
            <button type="button" className="ap-btn ap-btn--ghost ap-cp-lg" style={{ flex: 1 }} onClick={() => setDraftFilters({ category: '', format: '', assignment: '' })} disabled={!Object.values(draftFilters).some(Boolean)}>Clear filters</button>
            <button type="button" className="ap-btn ap-cp-lg" style={{ flex: 1 }} onClick={applyFilters}>Apply filters</button>
          </>
        )}
      >
        <div className="ap-cp-form">
          <label className="ap-cp-field"><span className="ap-cp-flab">Category</span>
            <select className="ap-input" aria-label="Category" value={draftFilters.category} onChange={e => setFilter('category', e.target.value)}>
              <option value="">All categories</option>
              {[...new Set([...categories, category, draftFilters.category].filter(Boolean))].map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="ap-cp-field"><span className="ap-cp-flab">Video format</span>
            <select className="ap-input" aria-label="Video format" value={draftFilters.format} onChange={e => setFilter('format', e.target.value)}>
              <option value="">All formats</option>
              {[...new Set([...formats, format, draftFilters.format].filter(Boolean))].map(value => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="ap-cp-field"><span className="ap-cp-flab">Creator</span>
            <select className="ap-input" aria-label="Creator" value={draftFilters.assignment} onChange={e => setFilter('assignment', e.target.value)}>
              <option value="">All campaigns</option>
              <option value="assigned">Creator assigned</option>
              <option value="unassigned">No creator assigned</option>
            </select>
          </label>
        </div>
      </BottomSheet>

      <BottomSheet
        open={!!confirmDelete}
        onClose={() => { if (!deletingId) setConfirmDelete(null); }}
        title="Delete this draft?"
        footer={(
          <>
            <button type="button" className="ap-btn ap-cp-soft ap-cp-lg" style={{ flex: 1 }} onClick={() => setConfirmDelete(null)} disabled={!!deletingId}>Cancel</button>
            <button type="button" className="ap-btn ap-btn--danger ap-cp-lg" style={{ flex: 1 }} onClick={confirmDeleteDraft} disabled={!!deletingId}>{deletingId ? 'Deleting…' : 'Delete draft'}</button>
          </>
        )}
      >
        <p className="ap-cp-p">&ldquo;{confirmDelete?.title || 'Untitled campaign'}&rdquo; will be deleted permanently. This can&rsquo;t be undone.</p>
      </BottomSheet>
    </AppShell>
  );
}

export default withBrandGate(Campaigns);
