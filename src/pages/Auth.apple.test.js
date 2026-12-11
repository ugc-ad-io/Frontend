import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { toast } from 'sonner';
jest.mock('axios', () => ({ post: jest.fn(), get: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
const mockNavigate = jest.fn(); const mockLogin = jest.fn(); let mockParams;
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate, useSearchParams: () => [mockParams] }));
jest.mock('../App', () => ({ useAuth: () => ({ login: mockLogin }) }));
jest.mock('framer-motion', () => {
  const React = require('react');
  return { motion: new Proxy({}, { get: (_, tag) => ({ initial, animate, exit, transition, whileTap, whileHover, ...props }) => React.createElement(tag, props) }), AnimatePresence: ({ children }) => children };
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host; let root;
beforeEach(() => {
  if (!window.crypto) window.crypto = require('crypto').webcrypto;
  localStorage.clear(); mockParams = new URLSearchParams('');
  axios.get.mockResolvedValue({ data: { enabled: true, client_id: 'io.ugcad.web', redirect_uri: 'https://ugcad.io/auth' } });
  window.AppleID = { auth: { init: jest.fn(), signIn: jest.fn(async () => ({ authorization: { state: window.AppleID.auth.init.mock.calls.at(-1)[0].state, id_token: 'apple-jwt' } })) } };
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); delete window.AppleID; });
const mount = async () => { const Auth = require('./Auth').default; await act(async () => root.render(<Auth />)); };
const clickApple = () => act(async () => host.querySelector('[data-testid=apple-web-signin-btn]').click());

test('Apple login exchanges the browser token and returns to the requested page', async () => {
  mockParams = new URLSearchParams('next=/browse-briefs');
  axios.post.mockResolvedValue({ data: { token: 'session', role: 'creator', profile_completed: true } });
  await mount(); await clickApple();
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/apple$/), expect.objectContaining({ identity_token: 'apple-jwt', role: 'creator', nonce: expect.any(String) }));
  expect(mockLogin).toHaveBeenCalledWith('session', expect.objectContaining({ role: 'creator' }));
  expect(mockNavigate).toHaveBeenCalledWith('/browse-briefs', { replace: true });
});

test('brand Apple signup keeps the chosen role and starts profile setup', async () => {
  mockParams = new URLSearchParams('mode=signup&role=business&ref=UGCALICE');
  axios.post.mockResolvedValue({ data: { token: 'session', role: 'business', profile_completed: false } });
  await mount(); await clickApple();
  expect(axios.post.mock.calls[0][1].role).toBe('business');
  expect(axios.post.mock.calls[0][1].referral_code).toBe('UGCALICE');
  expect(mockNavigate).toHaveBeenCalledWith('/profile-setup/business');
});

test('Apple two-step login resends the same nonce-bound credential with the code', async () => {
  axios.post.mockResolvedValueOnce({ data: { requires_2fa: true } }).mockResolvedValueOnce({ data: { token: 'session', role: 'creator', profile_completed: true } });
  await mount(); await clickApple();
  expect(mockLogin).not.toHaveBeenCalled();
  const body = axios.post.mock.calls[0][1];
  await act(async () => {
    const input = host.querySelector('#totp-code');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '123456');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post.mock.calls[1]).toEqual([expect.stringMatching(/\/auth\/apple\?totp_token=123456$/), body]);
  expect(mockLogin).toHaveBeenCalledTimes(1);
});

test('closing the popup is silent and never sends credentials to the API', async () => {
  window.AppleID.auth.signIn.mockRejectedValue({ error: 'popup_closed_by_user' });
  await mount(); await clickApple();
  expect(axios.post).not.toHaveBeenCalled();
  expect(toast.error).not.toHaveBeenCalled();
});
