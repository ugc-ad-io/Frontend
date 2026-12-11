import React, { act } from 'react';
import { createRoot } from 'react-dom/client';

jest.mock('axios', () => ({ get: jest.fn(() => Promise.resolve({ data: [] })), post: jest.fn(() => Promise.resolve({ data: {} })) }));
// CRA's old Jest resolver cannot follow v7's package exports. Use its real CJS entry.
jest.mock('react-router-dom', () => jest.requireActual('../../../node_modules/react-router/dist/development/index.js'));
jest.mock('../../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator', approval_status: 'approved' } }) }));
jest.mock('./platform', () => ({ useAppPlatform: () => {} }));
jest.mock('../../lib/liveUpdates', () => ({ useLiveEffect: () => {} }));
jest.mock('../screens/creator/OrderRoom', () => ({ __esModule: true, default: () => <div>Order detail</div> }));
jest.mock('../../components/CreatorTopNavLayout', () => ({ __esModule: true, default: ({ children }) => <div>{children}</div> }));
jest.mock('../../components/CreatorPageHead', () => ({ __esModule: true, default: () => null }));

// React Router uses TextEncoder when loaded in jsdom.
global.TextEncoder = require('util').TextEncoder;
global.TextDecoder = require('util').TextDecoder;
const { BrowserRouter, useLocation, useNavigate } = require('react-router-dom');
const AppShell = require('./AppShell').default;
const { BriefTabs, BriefDetail } = require('../screens/creator/briefsShared');
const Orders = require('../screens/creator/Orders').default;
const MyDealsHubPage = require('../../pages/MyDealsHubPage').default;
const MyActiveWorkPage = require('../../pages/MyActiveWorkPage').default;
const BrowseBriefs = require('../../pages/BrowseBriefs').default;
const { MyBidsContent } = require('../../pages/MyBidsPage');

let root;
let container;
let navigate;
function Harness({ children }) {
  navigate = useNavigate();
  const location = useLocation();
  return <><output>{location.pathname}{location.search}</output>{children}</>;
}
async function mount(ui, path = '/dashboard/creator') {
  window.history.replaceState({ idx: 0 }, '', path);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<BrowserRouter><Harness>{ui}</Harness></BrowserRouter>));
}
const click = async (el) => act(async () => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));
const byText = (selector, text) => [...container.querySelectorAll(selector)].find((el) => el.textContent.startsWith(text));
const path = () => container.querySelector('output').textContent;
async function move(to) { await act(async () => navigate(to)); }
async function back() {
  await act(async () => {
    const popped = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
    window.history.back();
    await popped;
  });
}
async function forward() {
  await act(async () => {
    const popped = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
    window.history.forward();
    await popped;
  });
}
beforeAll(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom has no layout/scroll implementation.
  Element.prototype.scrollTo = jest.fn();
});
afterAll(() => { delete Element.prototype.scrollTo; });
afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
});

test('creator main tabs retrace every visit, including Home, with one Back per visit', async () => {
  await mount(<AppShell title="Creator" />);
  const tab = (text) => byText('.ap-tab', text);
  await click(tab('Briefs'));
  await click(tab('Orders'));
  const orderIndex = window.history.state.idx;
  await click(tab('Orders'));
  expect(window.history.state.idx).toBe(orderIndex);
  await click(tab('Inbox'));
  await click(tab('Home'));
  await back(); expect(path()).toBe('/messages');
  await back(); expect(path()).toBe('/my-deals');
  await back(); expect(path()).toBe('/browse-briefs');
  await back(); expect(path()).toBe('/dashboard/creator');
});

test('creator header Back preserves the actual source tab and its query', async () => {
  await mount(<AppShell title="Order" back="/my-deals" tabs={false} />);
  await move('/my-deals?tab=completed');
  await move('/my-deals?campaign=example');
  await act(async () => {
    const popped = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
    container.querySelector('[aria-label="Back"]').click();
    await popped;
  });
  expect(path()).toBe('/my-deals?tab=completed');
});

test('Find briefs visits preserve Invites and Applied when Back is pressed', async () => {
  await mount(<BriefTabs active="all" />, '/browse-briefs');
  await click(byText('[role=tab]', 'Invites'));
  await click(byText('[role=tab]', 'Applied'));
  await click(byText('[role=tab]', 'Saved'));
  await back(); expect(path()).toBe('/browse-briefs?tab=applied');
  await back(); expect(path()).toBe('/browse-briefs?tab=invites');
  await back(); expect(path()).toBe('/browse-briefs');
});

test.each([
  ['app orders', () => <Orders />],
  ['website orders', () => <MyDealsHubPage />],
])('%s restores the selected tab on browser Back and Forward', async (_label, ui) => {
  await mount(ui(), '/my-deals');
  await click(byText('button', 'Delivered'));
  await click(byText('button', 'Completed'));
  expect(path()).toBe('/my-deals?tab=completed');
  await back();
  expect(path()).toBe('/my-deals?tab=delivered');
  const selected = container.querySelector('[role=tab][aria-selected=true], .ap-or-tab.is-on');
  expect(selected?.textContent).toMatch(/Delivered/);
  await back(); expect(path()).toBe('/my-deals');
  await forward();
  await forward();
  expect(path()).toBe('/my-deals?tab=completed');
  expect(byText('button', 'Completed').getAttribute('aria-selected')).toBe('true');
});

test('website brief tabs do not replace the previous tab', async () => {
  await mount(<BrowseBriefs />, '/browse-briefs');
  await click(byText('[role=tab]', 'Invites'));
  await click(byText('[role=tab]', 'Applied'));
  await back(); expect(path()).toBe('/browse-briefs?tab=invites');
  expect(byText('[role=tab]', 'Invites').getAttribute('aria-selected')).toBe('true');
});

test('application status survives a detail visit and follows browser Back', async () => {
  await mount(<MyBidsContent />, '/browse-briefs?tab=applied');
  await click(byText('[role=tab]', 'Accepted'));
  await move('/my-deals?campaign=example');
  await back();
  expect(path()).toBe('/browse-briefs?tab=applied&bidStatus=accepted');
  expect(byText('[role=tab]', 'Accepted').getAttribute('aria-selected')).toBe('true');
  await back();
  expect(byText('[role=tab]', 'All').getAttribute('aria-selected')).toBe('true');
});

test('active work preserves Completed after opening a deal and on browser Back', async () => {
  await mount(<MyActiveWorkPage />, '/my-active-work');
  await click(byText('[role=tab]', 'Completed'));
  await move('/my-deals?campaign=example');
  await back();
  expect(path()).toBe('/my-active-work?tab=completed');
  expect(byText('[role=tab]', 'Completed').getAttribute('aria-selected')).toBe('true');
  await back();
  expect(byText('[role=tab]', 'Active').getAttribute('aria-selected')).toBe('true');
});

test('a routed brief does not add overlay history or navigate twice on Back', async () => {
  function RoutedBrief() {
    const location = useLocation();
    const nav = useNavigate();
    return location.pathname === '/campaign/example'
      ? <BriefDetail routed brief={{ id: 'example', title: 'Brief', campaign: {} }} onClose={() => nav(-1)} />
      : null;
  }
  await mount(<RoutedBrief />, '/browse-briefs?tab=invites');
  await move('/campaign/example');
  expect(window.history.state.ugcSheet).toBeUndefined();
  await back();
  expect(path()).toBe('/browse-briefs?tab=invites');
});
