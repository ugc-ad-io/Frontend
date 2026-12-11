import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

jest.mock('react-router-dom', () => jest.requireActual('../../node_modules/react-router/dist/development/index.js'));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator', approval_status: 'approved', kyc_verified: true } }) }));
jest.mock('../components/CreatorTopNavLayout', () => ({ children }) => <main>{children}</main>);
jest.mock('../components/CreatorPageHead', () => ({ title }) => <h1>{title}</h1>);
jest.mock('../components/BidGate', () => ({ useBidGate: () => ({ ensureProfile: async () => true, percent: 20, showFee: fn => fn() }), BidFeeNotice: () => null }));
jest.mock('../pages/MyBidsPage', () => ({ MyBidsContent: () => null }));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: (fn, deps) => require('react').useEffect(fn, deps) }));
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), delete: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../utils/savedBriefs', () => ({
  getSavedIds: () => new Set(['beauty']),
  getSavedBriefs: () => [mockCampaign],
  hydrateSavedFromServer: () => Promise.resolve(),
  isBriefSaved: () => true,
  toggleSavedBrief: () => true,
}));

global.TextEncoder = require('util').TextEncoder;
global.TextDecoder = require('util').TextDecoder;
const { BrowserRouter, useLocation, useNavigate } = require('react-router-dom');
const BrowseBriefs = require('./BrowseBriefs').default;
const axios = require('axios');
const mockCampaign = { id: 'beauty', title: 'Serum video', product_category: 'Beauty', status: 'active', budget_max: 3000, delivery_days: 2, bids: [] };
let root; let host; let navigate;
function Screen() {
  const location = useLocation();
  navigate = useNavigate();
  return <><output>{location.pathname}{location.search}</output>{location.pathname === '/dashboard/creator'
    ? <h1>Dashboard</h1>
    : <BrowseBriefs savedOnly={location.pathname === '/saved'} />}</>;
}
async function mount(initial = '/dashboard/creator') {
  window.history.replaceState({ idx: 0 }, '', initial);
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => root.render(<BrowserRouter><Screen /></BrowserRouter>));
}
const click = el => act(async () => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
async function go(to) { await act(async () => navigate(to)); }
async function pop(direction = 'back', trigger) {
  await act(async () => {
    const event = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
    if (trigger) trigger(); else window.history[direction]();
    await event;
  });
}
const path = () => host.querySelector('output').textContent;
const detail = () => document.querySelector('[aria-label="Back to briefs"]');
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollTo = jest.fn();
  localStorage.clear();
  axios.get.mockReset();
  axios.get.mockImplementation(async url => ({ data: url.includes('/deals/') ? [] : url.includes('/campaigns/beauty') ? mockCampaign : [mockCampaign] }));
});
afterEach(async () => { await act(async () => root?.unmount()); host?.remove(); });

test.each(['/browse-briefs', '/browse-briefs?tab=saved&q=Serum', '/saved?q=Serum'])(
  'browser/swipe Back closes a brief before leaving its list: %s', async listUrl => {
    await mount(); await go(listUrl);
    const category = host.querySelector('select[aria-label="Category"]');
    await act(async () => { category.value = 'Beauty'; category.dispatchEvent(new Event('change', { bubbles: true })); });
    await click(host.querySelector('.cui-b-card-body'));
    expect(path()).toContain('open=beauty');
    expect(detail()).not.toBeNull();
    const detailUrl = path();
    await pop();
    expect(path()).toBe(listUrl);
    expect(detail()).toBeNull();
    expect(host.querySelector('select[aria-label="Category"]').value).toBe('Beauty');
    if (listUrl.includes('saved')) expect(host.querySelector('[role=tab][aria-selected=true]').textContent).toContain('Saved');
    await pop('forward');
    expect(path()).toBe(detailUrl);
    expect(detail()).not.toBeNull();
    await pop('back', () => detail().click());
    expect(path()).toBe(listUrl);
    expect(detail()).toBeNull();
    await pop();
    expect(path()).toBe('/dashboard/creator');
  }
);

test('a directly opened shared brief closes to its saved tab without adding a history loop', async () => {
  await mount('/browse-briefs?tab=saved&open=beauty');
  expect(detail()).not.toBeNull();
  await click(detail());
  expect(path()).toBe('/browse-briefs?tab=saved');
  expect(detail()).toBeNull();
  expect(window.history.state.idx).toBe(0);
});

test('Back from the apply form returns to the brief list instead of the dashboard', async () => {
  await mount(); await go('/browse-briefs');
  await click(host.querySelector('.cui-b-card-body'));
  await click([...document.querySelectorAll('button')].find(el => el.textContent === 'Apply now'));
  expect(document.querySelector('.cui-b-apply.is-form')).not.toBeNull();
  await pop();
  expect(path()).toBe('/browse-briefs');
  expect(detail()).toBeNull();
});

test('a late brief response cannot reopen the detail after browser Back', async () => {
  let finish;
  const usualGet = axios.get.getMockImplementation();
  axios.get.mockImplementation(url => url.includes('/campaigns/late')
    ? new Promise(resolve => { finish = resolve; }) : usualGet(url));
  await mount(); await go('/browse-briefs');
  await go('/browse-briefs?open=late');
  expect(detail()).toBeNull();
  await pop();
  expect(path()).toBe('/browse-briefs');
  await act(async () => finish({ data: { ...mockCampaign, id: 'late' } }));
  expect(detail()).toBeNull();
  expect(path()).toBe('/browse-briefs');
});
