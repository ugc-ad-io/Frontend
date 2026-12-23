import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { draftTotalBudget } from '../utils/budgetLabel';

// A draft was never sent to anyone: the detail page must offer Edit Draft (the same
// ?draft= resume the list and dashboard use), show no "Brief Sent" progress and the real budget.
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn(), success: jest.fn(), message: jest.fn(), info: jest.fn(), warning: jest.fn() } }));
jest.mock('../components/BrandTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/ChatPopup', () => () => null);
jest.mock('../components/PageModal', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/ReviewModal', () => () => null);
jest.mock('../components/CreatorProfileModal', () => () => null);
jest.mock('../components/BookingCard', () => () => null);
jest.mock('../components/VideoReviewModal', () => () => null);
jest.mock('../components/RevisionRequestModal', () => () => null);
jest.mock('./PostABrief', () => () => null);
jest.mock('./CampaignDetails', () => () => null);
jest.mock('./ShipmentTracking', () => () => null);
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'b1', role: 'business' } }) }));
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ id: 'camp1' }),
  useSearchParams: () => [new URLSearchParams(''), jest.fn()],
  useLocation: () => ({ state: null }),
}));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function mount(element) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(element));
  return { host, done: async () => { await act(async () => root.unmount()); host.remove(); } };
}
const wire = (campaign) => axios.get.mockImplementation((url) => {
  if (url.includes('/campaigns/camp1')) return Promise.resolve({ data: campaign });
  return Promise.resolve({ data: [] });
});
const base = { id: 'camp1', business_id: 'b1', title: 'Summer reel', bids: [], created_at: '2026-10-01T00:00:00Z' };

beforeEach(() => { jest.clearAllMocks(); });

test.each([
  [{ courier_status: 'requested' }, 'Awaiting label'],
  [{ courier_status: 'awaiting_pickup', tracking_id: 'TEST123' }, 'Awaiting label'],
  [{ courier_status: 'awaiting_pickup', label_url: '/label.pdf' }, 'Label ready - awaiting courier pickup'],
])('submitted shipments show progress and View shipment: %j', async (shipment, label) => {
  const campaign = { ...base, status: 'in_progress', requires_shipment: true, selected_creator: 'creator' };
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/campaigns/camp1') ? campaign
    : url.includes('/deals/business') ? [{ deal_id: 'camp1', campaign: { id: 'camp1' }, creator: { id: 'creator' }, can_use_shipping: true, shipment }]
      : [] }));
  const Detail = require('./BrandCampaignDetail').default;
  const { host, done } = await mount(<Detail />);
  try {
    const button = host.querySelector('[data-testid="add-shipment-btn"]');
    expect(button.textContent).toContain('View shipment');
    expect(host.textContent).toContain(label);
    expect(host.textContent).not.toContain('Add shipment details');
    expect(host.textContent).not.toContain('Not shipped yet');
  } finally { await done(); }
});

test.each(['pending_review', 'revision_requested'])('revision panel follows latest work (%s), not a retained response', async status => {
  const campaign = { ...base, status: 'work_submitted', selected_creator: 'creator',
    bids: [{ creator_id: 'creator', creator_name: 'Leena' }],
    work_submission: { id: 'new-version', version: 2, stage: 'raw', status, work_files: ['/v2.mp4'] } };
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/campaigns/camp1') ? campaign
    : url.includes('/deals/business') ? [{ deal_id: 'camp1', campaign: { id: 'camp1' }, creator: { id: 'creator' },
      revision_tracker: { latest_feedback: 'Fix the opening', creator_response: 'accepted', new_deadline_at: '2026-12-16T10:00:00Z' } }]
      : url.includes('/profile/creator') ? { id: 'creator', nickname: 'Leena' } : [] }));
  const Detail = require('./BrandCampaignDetail').default;
  const { host, done } = await mount(<Detail />);
  try {
    const tab = [...host.querySelectorAll('button')].find(button => /Work review/i.test(button.textContent));
    await act(async () => tab.click());
    const card = host.querySelector('.bcd-revcard');
    expect(card).toBeTruthy();
    if (status === 'pending_review') {
      expect(card.textContent).toContain('Revised content submitted. Awaiting your review.');
      expect(card.textContent).toContain('Previous revision request');
      expect(card.textContent).not.toContain('reworking');
      expect(card.querySelector('.bcd-revcard-foot')).toBeNull();
    } else {
      expect(card.textContent).toContain('reworking');
      expect(card.querySelector('.bcd-revcard-foot')).toBeTruthy();
    }
  } finally { await done(); }
});

test('open-slot applicant shows the profile photo and tries alternate images before an initial', async () => {
  wire({ ...base, status: 'active', creators_wanted: 3, bids: [{
    id: 'bid', creator_id: 'anuj', creator_name: 'Anuj', amount: 500,
    creator_photo: '/uploads/anuj.jpg', creator_photos: ['/uploads/alternate.jpg'],
  }] });
  const Detail = require('./BrandCampaignDetail').default;
  const { host, done } = await mount(<Detail />);
  try {
    const avatar = host.querySelector('.bui-bid .bui-ava36');
    expect(avatar.querySelector('img').src).toContain('/uploads/anuj.jpg');
    await act(async () => avatar.querySelector('img').dispatchEvent(new Event('error')));
    expect(avatar.querySelector('img').src).toContain('/uploads/alternate.jpg');
    expect(avatar.closest('a').getAttribute('href')).toBe('/dashboard/business/creator/anuj');
  } finally { await done(); }
});

test('campaign heading and creator card render while deal and full profile requests are still pending', async () => {
  axios.get.mockImplementation(url => {
    if (url.includes('/campaigns/camp1')) return Promise.resolve({ data: {
      ...base, status: 'in_progress', selected_creator: 'creator',
      hired_creators: [{ id: 'creator', name: 'Deshna' }],
    } });
    if (url.includes('/deals/business') || url.includes('/profile/')) return new Promise(() => {});
    return Promise.resolve({ data: [] });
  });
  const Detail = require('./BrandCampaignDetail').default;
  const { host, done } = await mount(<Detail />);
  try {
    expect(host.querySelector('h1').textContent).toBe('Summer reel');
    expect(host.textContent).toContain('Deshna');
    expect(host.querySelector('.bcd[aria-hidden="true"]')).toBeNull();
  } finally { await done(); }
});

test('draftTotalBudget: stored total wins, else per-video x deliverables x creators, else 0', () => {
  expect(draftTotalBudget({ budget: 9000, budget_max: 1 })).toBe(9000);
  expect(draftTotalBudget({ per_video_budget: 2000, creators_wanted: 2, deliverable_items: [{ quantity: 2 }, {}] })).toBe(12000);
  expect(draftTotalBudget({ budget_max: 1500 })).toBe(1500);
  expect(draftTotalBudget({})).toBe(0);
});

describe('Campaign detail for a draft', () => {
  test('Edit Draft reopens the brief wizard on this draft; no fake progress; derived budget', async () => {
    wire({ ...base, status: 'draft', per_video_budget: 2000, creators_wanted: 2, deliverable_items: [{ quantity: 3 }] });
    const Detail = require('./BrandCampaignDetail').default;
    const { host, done } = await mount(<Detail />);
    try {
      const edit = host.querySelector('[data-testid="edit-draft-btn"]');
      expect(edit.textContent).toContain('Edit Draft');
      await act(async () => { edit.click(); });
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard/business/post-brief?draft=camp1');
      expect(host.textContent).not.toContain('Campaign progress');
      expect(host.textContent).not.toContain('Brief Sent');
      expect(host.textContent).toContain('This campaign is a draft');
      expect(host.querySelector('.bui-budget').textContent).toContain('₹12,000');
      expect(host.textContent).toContain('Created ');
    } finally { await done(); }
  });

  test('a draft with no budget says "Not set yet", never Rs. 0', async () => {
    wire({ ...base, status: 'draft' });
    const Detail = require('./BrandCampaignDetail').default;
    const { host, done } = await mount(<Detail />);
    try {
      expect(host.querySelector('.bui-budget').textContent).toContain('Not set yet');
      expect(host.querySelector('.bui-budget').textContent).not.toContain('₹0');
    } finally { await done(); }
  });

  test('a live campaign keeps its progress timeline and has no Edit Draft', async () => {
    wire({ ...base, status: 'active', budget_min: 2000, budget_max: 2000 });
    const Detail = require('./BrandCampaignDetail').default;
    const { host, done } = await mount(<Detail />);
    try {
      expect(host.querySelector('[data-testid="edit-draft-btn"]')).toBeNull();
      expect(host.textContent).toContain('Campaign progress');
      expect(host.textContent).toContain('Launched ');
    } finally { await done(); }
  });
});

test('shipping shows the courier and ship-by date, and picking a creator pill stays on Overview', async () => {
  const campaign = { ...base, status: 'in_progress', requires_shipment: true, product_shipping_by: '2026-12-17',
    selected_creator: 'c1', selected_creators: ['c1', 'c2'], hired_creators: [{ id: 'c1', name: 'Srishti' }, { id: 'c2', name: 'Soumya' }] };
  const deal = (id) => ({ deal_id: id, campaign: { id: 'camp1' }, creator: { id }, can_use_shipping: true,
    shipment: { courier_status: 'awaiting_pickup', courier_name: 'Delhivery', tracking_id: '5323', label_url: '/label.pdf' } });
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/campaigns/camp1') ? campaign
    : url.includes('/deals/business') ? [deal('c1'), deal('c2')] : url.includes('/profile/') ? {} : [] }));
  const Detail = require('./BrandCampaignDetail').default;
  const { host, done } = await mount(<Detail />);
  try {
    expect(host.textContent).toContain('CourierDelhivery');
    expect(host.textContent).toContain('Ship byDec 17, 2026');
    await act(async () => host.querySelector('[data-testid="creator-tab-c2"]').click());
    expect(host.querySelector('[aria-label="Campaign sections"] [aria-selected="true"]').textContent).toContain('Overview');
    expect(host.querySelector('[data-testid="creator-tab-c2"]').getAttribute('aria-selected')).toBe('true');
  } finally { await done(); }
});

test('switching creators hides the previous work while loading and ignores a superseded response', async () => {
  const pending = [];
  const campaign = { ...base, status: 'in_progress', selected_creators: ['c1', 'c2'],
    hired_creators: [{ id: 'c1', name: 'Srishti' }, { id: 'c2', name: 'Soumya' }] };
  const work = (creator) => ({ id: `work-${creator}`, status: 'pending_review', stage: 'raw', work_files: [`/${creator}.mp4`] });
  axios.get.mockImplementation(url => {
    if (url.includes('/work/campaign/')) return new Promise(resolve => pending.push({ url, resolve }));
    return Promise.resolve({ data: url.includes('/campaigns/camp1') ? campaign : [] });
  });
  const Detail = require('./BrandCampaignDetail').default;
  const { host, done } = await mount(<Detail />);
  const choose = async creator => act(async () => host.querySelector(`[data-testid="creator-tab-${creator}"]`).click());
  const openWork = async () => act(async () => [...host.querySelectorAll('[aria-label="Campaign sections"] button')].find(b => b.textContent.includes('Work review')).click());
  const finish = async (index, creator) => act(async () => pending[index].resolve({ data: work(creator) }));
  const video = () => host.querySelector('.bwr-thumb video');
  try {
    await openWork();
    await finish(0, 'c1');
    await choose('c1');
    expect(video().src).toContain('/c1.mp4');
    await choose('c2');
    expect(pending[1].url).toContain('creator_id=c2');
    expect(video()).toBeNull();
    await choose('c1');
    await finish(1, 'c2');
    expect(video()?.src || '').not.toContain('/c2.mp4');
    await finish(2, 'c1');
    expect(video().src).toContain('/c1.mp4');
    await choose('c2');
    await finish(3, 'c2');
    expect(video().src).toContain('/c2.mp4');
    expect(host.querySelector('[data-testid="creator-tab-c2"]').getAttribute('aria-selected')).toBe('true');
  } finally { await done(); }
});
