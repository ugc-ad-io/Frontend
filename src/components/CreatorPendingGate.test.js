import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';

global.TextEncoder = require('util').TextEncoder;
global.TextDecoder = require('util').TextDecoder;
jest.mock('react-router-dom', () => jest.requireActual('../../node_modules/react-router/dist/development/index.js'));
const { BrowserRouter, Routes, Route } = require('react-router-dom');
const CreatorPendingGate = require('./CreatorPendingGate').default;
const CreatorProfileSetup = require('../pages/CreatorProfileSetup').default;
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
const mockUser = { id: 'unfinished-creator', role: 'creator', approval_status: 'pending', profile_completed: false };
jest.mock('../App', () => ({ useAuth: () => ({ user: mockUser, setUser: jest.fn(), logout: jest.fn() }) }));
jest.mock('./CreatorOnboardBar', () => () => null);

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => {
  sessionStorage.clear();
  mockUser.profile_completed = false;
  axios.get.mockResolvedValue({ data: {} });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

const render = () => act(async () => root.render(<BrowserRouter><Routes>
  <Route path="/dashboard/creator" element={<CreatorPendingGate user={mockUser} />} />
  <Route path="/browse-briefs" element={<CreatorPendingGate user={mockUser} />} />
  <Route path="/profile-setup/creator" element={<CreatorProfileSetup />} />
</Routes></BrowserRouter>));

test.each(['/dashboard/creator', '/browse-briefs'])(
  'browser Back to %s resumes the unfinished form with its draft, without showing In review', async path => {
    window.history.replaceState({ idx: 0 }, '', path);
    window.history.pushState({ idx: 1 }, '', '/profile-setup/creator');
    await render();
    await act(async () => {
      const name = host.querySelector('#ps-name');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(name, 'My unfinished profile');
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      const popped = new Promise(resolve => window.addEventListener('popstate', resolve, { once: true }));
      window.history.back(); await popped;
    });
    expect(window.location.pathname).toBe('/profile-setup/creator');
    expect(host.querySelector('#ps-name').value).toBe('My unfinished profile');
    expect(host.textContent).not.toContain('with our review team');
    expect(host.textContent).not.toContain('In review');
    expect(axios.put).not.toHaveBeenCalled();
  }
);

test('a submitted profile still sees the review screen', async () => {
  mockUser.profile_completed = true;
  window.history.replaceState({ idx: 0 }, '', '/dashboard/creator');
  await render();
  expect(host.textContent).toContain('In review');
  expect(host.textContent).toContain('with our review team');
  expect(host.querySelector('#ps-name')).toBeNull();
});
