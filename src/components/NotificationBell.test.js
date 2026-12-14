import { act, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import NotificationBell from './NotificationBell';

jest.mock('axios', () => ({ get: jest.fn(), patch: jest.fn(), post: jest.fn() }));
let mockUser = { id: 'creator-one', role: 'creator' };
jest.mock('../App', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('sonner', () => ({ toast: Object.assign(jest.fn(), { error: jest.fn() }) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
beforeEach(() => { mockUser = { id: 'creator-one', role: 'creator' }; });

test('bell refuses other creator and brand rows, counts, and toast contents', async () => {
  const rows = [
    { id: 'own', user_id: 'creator-one', title: 'Your delivery', read: false },
    { id: 'other', user_id: 'creator-two', title: 'Other creator private update', read: false },
    { id: 'brand', user_id: 'brand-two', title: 'Brand private update', read: false },
  ];
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('unread-count')
    ? { user_id: 'brand-two', count: 99 } : rows }));
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<NotificationBell />));
  await act(async () => host.querySelector('button').click());
  expect(host.textContent).toContain('Your delivery');
  expect(host.textContent).not.toContain('Other creator private update');
  expect(host.textContent).not.toContain('Brand private update');
  expect(host.querySelector('.notification-badge')).toBeNull();
  await act(async () => root.unmount()); host.remove();
});

test('switching between creators hides saved rows and badge before passive effects run', async () => {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  const captures = [];
  function Capture({ account }) {
    useLayoutEffect(() => { captures.push({ text: host.textContent, badge: host.querySelector('.notification-badge')?.textContent || '' }); }, [account]);
    return <NotificationBell />;
  }
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.endsWith('unread-count')
    ? { user_id: 'creator-one', count: 4 }
    : [{ id: 'own', user_id: 'creator-one', title: 'First creator private update', read: false }] }));
  await act(async () => root.render(<Capture account="first" />));
  await act(async () => host.querySelector('button').click());
  expect(host.textContent).toContain('First creator private update');
  mockUser = { id: 'creator-two', role: 'creator' };
  axios.get.mockImplementation(() => new Promise(() => {}));
  await act(async () => root.render(<Capture account="second" />));
  expect(captures[captures.length - 1].text).not.toContain('First creator private update');
  expect(captures[captures.length - 1].badge).toBe('');
  await act(async () => root.unmount()); host.remove();
});
