import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import BrowseBriefs from './BrowseBriefs';

const mockNav = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNav,
  useLocation: () => ({ pathname: '/browse-briefs', hash: '', state: null }),
  useSearchParams: () => {
    const [params, setParams] = require('react').useState(new URLSearchParams());
    return [params, (next) => setParams(new URLSearchParams(next))];
  },
}));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator' } }) }));
jest.mock('../components/CreatorTopNavLayout', () => ({ children }) => <main>{children}</main>);
jest.mock('../components/CreatorPageHead', () => ({ title }) => <h1>{title}</h1>);
jest.mock('../components/BidGate', () => ({ useBidGate: () => ({ ensureProfile: async () => true, percent: 100 }) }));
jest.mock('../pages/MyBidsPage', () => ({ MyBidsContent: () => null }));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: (fn, deps) => require('react').useEffect(fn, deps) }));
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(() => Promise.resolve()), delete: jest.fn(() => Promise.resolve()) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const campaigns = [
  { id: 'beauty', title: 'Serum video', product_category: 'Beauty', status: 'active', budget_max: 3000, delivery_days: 2, requires_shipment: true, bids: [] },
  { id: 'fashion', title: 'Clothes video', product_category: 'Fashion', status: 'active', budget_max: 6000, delivery_days: 8, bids: [] },
];
let host; let root;
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const click = (el) => act(async () => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
beforeEach(async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear(); mockNav.mockClear();
  axios.post.mockResolvedValue({ data: {} }); axios.delete.mockResolvedValue({ data: {} });
  window.scrollTo = jest.fn();
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 950 });
  axios.get.mockImplementation(async (url) => ({ data: url.includes('/saved-briefs') ? { campaign_ids: [] } : url.includes('/deals/') ? [] : campaigns }));
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => root.render(<BrowseBriefs />)); await flush();
});
afterEach(() => { act(() => root.unmount()); host.remove(); document.body.innerHTML = ''; });

test('filters apply in place; saving inside a brief retains tabs, filters and scroll position', async () => {
  const category = host.querySelector('select[aria-label="Category"]');
  await act(async () => { category.value = 'Beauty'; category.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(host.textContent).toContain('Serum video'); expect(host.textContent).not.toContain('Clothes video');
  await click(host.querySelector('.cui-b-card-body'));
  const dialog = document.querySelector('[role="dialog"]');
  expect(dialog.textContent).toContain('Product will be shipped');
  await click(dialog.querySelector('[aria-label="Save brief"]'));
  expect(dialog.querySelector('[aria-pressed="true"]')).toBeTruthy();
  await click(dialog.querySelector('[aria-label="Back to briefs"]'));
  expect(window.scrollTo).toHaveBeenCalledWith(0, 950);
  await click([...host.querySelectorAll('[role="tab"]')].find(e => e.textContent.startsWith('Saved')));
  expect(host.querySelector('[aria-label="Category"]')).toBeTruthy();
  expect(host.querySelector('[aria-label="Deadline"]')).toBeTruthy();
  expect(host.textContent).toContain('Serum video');
  expect(mockNav).not.toHaveBeenCalled();
});

test('brief links preserve native Ctrl/Command-click behaviour', async () => {
  const link = host.querySelector('.cui-b-card-body');
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true });
  await act(async () => link.dispatchEvent(event));
  expect(event.defaultPrevented).toBe(false);
  expect(link.getAttribute('href')).toContain('?open=beauty');
  expect(document.querySelector('[role="dialog"]')).toBeNull();
});
