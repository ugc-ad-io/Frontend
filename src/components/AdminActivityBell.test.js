import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AdminActivityBell from './AdminActivityBell';
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn() }));
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('admin bell shows authorised updates and opens the support ticket', async () => {
  const item = { id: 'notification', title: 'New support ticket', message: 'Creator One: Order help', link: '/dashboard/admin/support?ticket=one', read: false, created_at: '2026-12-11T10:00:00Z' };
  axios.get.mockImplementation(async (url) => ({ data: url.endsWith('unread-count') ? { count: 1 } : [item] }));
  axios.patch.mockResolvedValue({ data: {} });
  axios.post.mockResolvedValue({ data: {} });
  const host = document.createElement('div'); const root = createRoot(host);
  try {
    await act(async () => root.render(<AdminActivityBell />));
    expect(host.querySelector('.admin-activity-toggle').textContent).toContain('1');
    await act(async () => host.querySelector('button').click());
    expect(host.textContent).toContain('Creator One: Order help');
    await act(async () => host.querySelector('.admin-activity-item').click());
    expect(axios.patch).toHaveBeenCalledWith(expect.stringMatching(/notifications\/notification\/read$/));
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard/admin/support?ticket=one');
  } finally { await act(async () => root.unmount()); }
});
