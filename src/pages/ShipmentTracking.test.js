import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import ShipmentTracking from './ShipmentTracking';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
jest.mock('../App', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('react-router-dom', () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => [new URLSearchParams()],
}));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
jest.mock('../components/BrandTopNavLayout', () => ({ children }) => children);
jest.mock('../components/CreatorTopNavLayout', () => ({ children }) => children);

let mockUser;
let root;
let host;
const onClose = jest.fn();
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 'brand-1', role: 'business' };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  axios.get.mockImplementation(async (url) => {
    if (url.includes('/campaigns/')) return { data: { id: 'campaign-1', business_id: 'brand-1', title: 'Test campaign' } };
    if (url.includes('/shipment/')) return { data: null };
    return { data: {} };
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

const openTracking = () => act(async () => {
  root.render(<ShipmentTracking embedCampaignId="campaign-1" onClose={onClose} />);
});

test('brand opens the product form directly without an extra shipment button', async () => {
  await openTracking();
  expect(document.querySelector('#s-desc')).not.toBeNull();
  expect(document.body.textContent).not.toContain('Ready to ship');
  expect(document.querySelector('[data-testid="ship-product-btn"]')).toBeNull();
  const cancel = [...document.querySelectorAll('button')].find((button) => button.textContent.includes('Cancel'));
  await act(async () => cancel.click());
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('waits for shipment lookup before opening the form for an existing shipment', async () => {
  let resolveShipment;
  const get = axios.get.getMockImplementation();
  axios.get.mockImplementation((url) => url.includes('/shipment/')
    ? new Promise((resolve) => { resolveShipment = resolve; }) : get(url));
  await openTracking();
  expect(document.querySelector('#s-desc')).toBeNull();
  await act(async () => resolveShipment({ data: { status: 'requested', requested: true } }));
  expect(document.querySelector('#s-desc')).toBeNull();
  expect(host.textContent).toContain('Tracking Information');
});

test('creator keeps the tracking empty state without opening a shipping form', async () => {
  mockUser = { id: 'creator-1', role: 'creator' };
  await openTracking();
  expect(document.querySelector('#s-desc')).toBeNull();
  expect(host.textContent).toContain('No shipment details available yet');
});
