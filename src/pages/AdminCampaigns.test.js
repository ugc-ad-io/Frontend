import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AdminCampaigns from './AdminCampaigns';
jest.mock('../App', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../components/AdminLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../lib/useIsPhone', () => () => false);
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: (...args) => require('react').useEffect(...args) }));

const click = (el) => act(async () => el.dispatchEvent(new MouseEvent('click', { bubbles: true })));

test('desktop briefs: Approved tab shows approved briefs without Approve/Reject', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const pending = { id: 'p1', title: 'Summer Serum', brand_name: 'Glow', status: 'pending_approval', budget_min: 1, budget_max: 2 };
  const approved = { id: 'a1', title: 'Spring Kurta', brand_name: 'Weave', status: 'active', approved_at: '2026-12-01T10:00:00Z', budget_min: 1, budget_max: 2 };
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.includes('/admin/pending-campaigns') ? [pending] : [pending, approved] }));
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<AdminCampaigns />));
  try {
    expect(container.querySelector('[data-testid="approve-campaign-p1"]')).not.toBeNull();
    await click(container.querySelector('[data-testid="briefs-view-approved"]'));
    expect(container.textContent).toContain('Spring Kurta');
    expect(container.textContent).not.toContain('Summer Serum');
    expect(container.querySelector('[data-testid^="approve-campaign-"]')).toBeNull();
    expect(container.querySelector('[data-testid^="reject-campaign-"]')).toBeNull();
    await click(container.querySelector('[data-testid="campaign-a1"]'));
    expect(container.querySelector('.ac-btn-approve, .ac-btn-reject')).toBeNull();
  } finally { await act(async () => root.unmount()); container.remove(); }
});
