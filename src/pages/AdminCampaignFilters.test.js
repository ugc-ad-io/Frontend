import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AdminAllCampaigns from './AdminAllCampaigns';
import AdminCampaigns from './AdminCampaigns';

jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
let mockUrl = '';
jest.mock('react-router-dom', () => ({
  useSearchParams: () => {
    const [params, set] = require('react').useState(() => new URLSearchParams(mockUrl));
    return [params, (next) => set(new URLSearchParams(next))];
  },
}));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() } }));
jest.mock('../components/AdminLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../App', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
jest.mock('../utils/adminRoles', () => ({ can: () => true }));
jest.mock('../lib/useIsPhone', () => () => false);
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: (fn) => require('react').useEffect(() => { fn(); }, []) }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const rows = [
  { id: 'a', title: 'Alpha', status: 'active', category: 'Fashion', brand_name: 'Levis' },
  { id: 'b', title: 'Beta', status: 'paused', resume_requested_at: '2026-12-24', category: 'Fitness', brand_name: 'Sleek' },
];
let host;
let root;
const render = async (ui, url) => {
  axios.get.mockResolvedValue({ data: rows });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  mockUrl = url;
  await act(async () => root.render(ui));
};
const click = (el) => act(async () => { el.click(); });
const shown = () => Array.from(host.querySelectorAll('h3, tbody strong'), (n) => n.textContent);

afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

test('a notification link shows only that campaign, and status chips filter the rest', async () => {
  await render(<AdminAllCampaigns />, 'campaign=b');
  expect(shown()).toEqual(['Beta']);
  await click(host.querySelector('[data-testid="campaign-filter-active"]'));
  expect(shown()).toEqual(['Alpha']);
  await click(host.querySelector('[data-testid="campaign-filter-resume_requested"]'));
  expect(shown()).toEqual(['Beta']);
});

test('briefs can be filtered by category', async () => {
  await render(<AdminCampaigns />, '');
  const select = host.querySelector('select');
  await act(async () => {
    select.value = 'fitness';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(shown()).toEqual(['Beta']);
});

test('briefs has an All campaigns tab with a status filter and no approve buttons', async () => {
  await render(<AdminCampaigns />, '');
  await click(host.querySelector('[data-testid="briefs-view-all"]'));
  expect(shown()).toEqual(['Alpha', 'Beta']);
  expect(host.querySelector('[data-testid="approve-campaign-a"]')).toBeNull();
  // Active briefs can be held, paused ones resumed; both can be banned or deleted.
  ['pause-a', 'resume-b', 'ban-a', 'delete-b'].forEach((id) => expect(host.querySelector(`[data-testid="campaign-${id}"]`)).not.toBeNull());
  axios.post.mockResolvedValue({ data: {} });
  await click(host.querySelector('[data-testid="campaign-pause-a"]'));
  await click(host.querySelector('[data-testid="confirm-moderation"]'));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/admin/campaigns/a/pause'), { reason: '' });
  const select = host.querySelector('[aria-label="Filter by status"]');
  await act(async () => {
    select.value = 'paused';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(shown()).toEqual(['Beta']);
});
