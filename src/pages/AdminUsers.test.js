import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AdminUsers from './AdminUsers';
jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'admin', role: 'admin', admin_role: 'founder' } }) }));
jest.mock('../components/AdminLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: (...args) => require('react').useEffect(...args) }));
test.each([
  [[{ id: 'creator', role: 'creator', nickname: 'Arushi', email: 'creator@example.com', profile: {} }]],
  [[null, { id: 'creator', role: 'creator', nickname: 'Arushi', email: 'creator@example.com', profile: { category: ['Fashion', 'Beauty'] } }]],
])('admin users renders the loaded directory without crashing', async (users) => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  axios.get.mockResolvedValue({ data: users });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  try { await act(async () => root.render(<AdminUsers />)); expect(container.textContent).toContain('Arushi'); }
  finally { await act(async () => root.unmount()); container.remove(); }
});

test('creator drawer lists their deals, matched by id', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  axios.get.mockImplementation((url) => {
    if (url.endsWith('/admin/deals')) {
      return Promise.resolve({ data: [
        { id: 'd1', creator_id: 'creator', business_id: 'b', campaign_title: 'Serum reel', current_state: 'in_progress', escrow: 1500 },
        { id: 'd2', creator_id: 'other', business_id: 'b', campaign_title: 'Not theirs', escrow: 900 },
      ] });
    }
    if (url.endsWith('/admin/disputes')) return Promise.resolve({ data: { disputes: [] } });
    return Promise.resolve({ data: [{ id: 'creator', role: 'creator', nickname: 'Arushi', email: 'creator@example.com', profile: {} }] });
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const click = async (match) => {
    const el = [...container.querySelectorAll('button, tr')].find(match);
    await act(async () => { el.click(); });
  };
  try {
    await act(async () => root.render(<AdminUsers />));
    await click((el) => (el.getAttribute('title') || el.getAttribute('aria-label') || el.textContent).trim().startsWith('View'));
    await click((el) => el.textContent.trim() === 'Deals');
    expect(container.textContent).toContain('Serum reel');
    expect(container.textContent).toContain('1,500');
    expect(container.textContent).not.toContain('Not theirs');
  } finally { await act(async () => root.unmount()); container.remove(); }
});

test('users table shows each creator activity tag', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  axios.get.mockResolvedValue({ data: [
    { id: 's', role: 'creator', nickname: 'Sia', email: 's@example.com', activity_tag: 'super_active', profile: {} },
    { id: 'i', role: 'creator', nickname: 'Ira', email: 'i@example.com', activity_tag: 'inactive', profile: {} },
  ] });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(<AdminUsers />));
    expect(container.querySelector('[data-testid="user-row-s"] td:nth-child(2)').textContent).toBe('SiaSuper active');
    expect(container.querySelector('[data-testid="user-row-i"] td:nth-child(2)').textContent).toBe('IraInactive');
  } finally { await act(async () => root.unmount()); container.remove(); }
});
