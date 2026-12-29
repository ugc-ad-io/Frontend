import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AdminNotifications from './AdminNotifications';

jest.mock('axios', () => ({ get: jest.fn(), patch: jest.fn(), post: jest.fn() }));
jest.mock('../components/AdminLayout', () => ({ children }) => <main>{children}</main>);
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../lib/liveUpdates', () => ({ publishLiveUpdate: jest.fn() }));

let root, container;
beforeEach(() => {
  jest.clearAllMocks();
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div'); document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => { await act(async () => root.unmount()); container.remove(); });
const item = i => ({ id: String(i), title: `Update ${i}`, message: 'Full notification message', read: false, created_at: '2026-12-12T10:00:00Z', link: '/admin/kyc' });
const button = label => [...container.querySelectorAll('button')].find(b => b.textContent === label);

test('pages past the dropdown limit and filters unread notifications from the start', async () => {
  axios.get.mockResolvedValueOnce({ data: Array.from({ length: 51 }, (_, i) => item(i)) });
  await act(async () => root.render(<AdminNotifications />));
  expect(container.querySelectorAll('article')).toHaveLength(50);
  axios.get.mockResolvedValueOnce({ data: [item(50)] });
  await act(async () => button('Next').click());
  expect(axios.get.mock.calls[1][1].params.offset).toBe(50);
  expect(container.textContent).toContain('Update 50');
  axios.get.mockResolvedValueOnce({ data: [] });
  await act(async () => button('Unread').click());
  expect(axios.get.mock.calls[2][1].params).toEqual({ offset: 0, limit: 51, unread_only: true });
  expect(container.textContent).toContain('You’re all caught up');
});

test('opens a notification destination and marks it read', async () => {
  axios.get.mockResolvedValue({ data: [item(1)] });
  axios.patch.mockResolvedValue({});
  await act(async () => root.render(<AdminNotifications />));
  await act(async () => container.querySelector('.admin-notifications-open').click());
  expect(axios.patch).toHaveBeenCalledWith(expect.stringContaining('/1/read'));
  expect(mockNavigate).toHaveBeenCalledWith('/dashboard/admin/kyc');
  expect(container.querySelector('.is-unread')).toBeNull();
});

test('failed loading offers a retry without claiming the inbox is empty', async () => {
  axios.get.mockRejectedValueOnce(new Error('offline'));
  await act(async () => root.render(<AdminNotifications />));
  expect(container.querySelector('[role="alert"]')).not.toBeNull();
  expect(container.textContent).not.toContain('No notifications here');
  axios.get.mockResolvedValueOnce({ data: [item(1)] });
  await act(async () => button('Retry').click());
  expect(container.textContent).toContain('Update 1');
});

test('a new notification is confirmed once, then sent with the chosen channel and audience', async () => {
  axios.get.mockResolvedValue({ data: [] });
  axios.post.mockResolvedValue({ data: { message: 'Sent' } });
  await act(async () => root.render(<AdminNotifications />));
  await act(async () => button('New notification').click());
  const type = (el, proto, value) => act(async () => {
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => container.querySelector('input[name="channel"][value="both"]').click());
  await act(async () => container.querySelector('input[name="audience"][value="both"]').click());
  await type(container.querySelector('input[maxlength="120"]'), HTMLInputElement, 'Holiday');
  await type(container.querySelector('textarea'), HTMLTextAreaElement, 'We are closed Friday');
  await act(async () => button('Send').click());
  expect(axios.post).not.toHaveBeenCalled();
  await act(async () => button('Confirm send').click());
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/admin/broadcast-notification'), {
    channel: 'both', target_roles: ['business', 'creator'], title: 'Holiday', message: 'We are closed Friday', link: null,
  });
});
