// A saved login the server rejects (401 from the auth dependency) must send the user back to sign-in.
jest.mock('axios', () => {
  const rejectHandlers = [];
  const requestHandlers = [];
  const successHandlers = [];
  const fn = jest.fn();
  fn.interceptors = { request: { use: jest.fn((handler) => requestHandlers.push(handler)) }, response: { use: jest.fn((ok, rej) => { successHandlers.push(ok); rejectHandlers.push(rej); }) } };
  fn.getAdapter = jest.fn(() => jest.fn());
  fn.defaults = { adapter: [] };
  fn.getUri = jest.fn(() => '');
  fn.rejectHandlers = rejectHandlers;
  fn.requestHandlers = requestHandlers;
  fn.successHandlers = successHandlers;
  return { __esModule: true, default: fn };
});
jest.mock('sonner', () => ({ Toaster: () => null, toast: { success: jest.fn(), error: jest.fn() } }));

const axios = require('axios').default;
require('./App');
const { setSessionToken } = require('./utils/sessionOwnership');

const rejected = axios.rejectHandlers[axios.rejectHandlers.length - 1];
const err = (url, status, detail) => ({ config: { url, method: 'post' }, response: { status, data: { detail } } });

let replace;
beforeEach(() => {
  replace = jest.fn();
  delete window.location;
  window.location = { pathname: '/my-deals', search: '?tab=a', replace };
  delete window.__ugcadSessionEnded;
  setSessionToken('t');
});

test('expired token on an app page clears the token and goes to /auth with ?next', async () => {
  await expect(rejected(err('http://x/api/bids', 401, 'Token expired'))).rejects.toBeDefined();
  expect(localStorage.getItem('token')).toBeNull();
  expect(replace).toHaveBeenCalledWith('/auth?next=%2Fmy-deals%3Ftab%3Da');
});

test('a wrong password (401 from /auth/login) is left to the form', async () => {
  await expect(rejected(err('http://x/api/auth/login', 401, 'Invalid credentials'))).rejects.toBeDefined();
  expect(localStorage.getItem('token')).toBe('t');
  expect(replace).not.toHaveBeenCalled();
});

test('on a public page the token is cleared but the page is not reloaded', async () => {
  window.location.pathname = '/terms';
  await expect(rejected(err('http://x/api/bids', 401, 'Invalid token'))).rejects.toBeDefined();
  expect(localStorage.getItem('token')).toBeNull();
  expect(replace).not.toHaveBeenCalled();
});

test('a 403 does not end the session', async () => {
  await expect(rejected(err('http://x/api/admin/x', 403, 'Forbidden'))).rejects.toBeDefined();
  expect(localStorage.getItem('token')).toBe('t');
});

test('push registration and logout keep their captured account authorization', () => {
  const authorize = axios.requestHandlers[0];
  localStorage.setItem('token', 'new-creator-session');
  const config = authorize({ headers: { Authorization: 'Bearer previous-brand-session' } });
  expect(config.headers.Authorization).toBe('Bearer previous-brand-session');
  expect(authorize({ headers: {} }).headers.Authorization).toBe('Bearer new-creator-session');
});

test('an old auth or notification response cannot update the newly signed-in account', () => {
  const authorize = axios.requestHandlers[0];
  setSessionToken('creator-one');
  const config = authorize({ url: '/api/auth/me', headers: {} });
  setSessionToken('brand-two');
  expect(() => axios.successHandlers[0]({ config, data: { id: 'creator-one' } })).toThrow('Account session changed');
});

test('an old request returning 401 cannot log out the next account', async () => {
  const authorize = axios.requestHandlers[0];
  setSessionToken('creator-one');
  const config = authorize({ url: '/api/notifications/my-notifications', headers: {} });
  setSessionToken('brand-two');
  await expect(rejected({ config, response: { status: 401, data: { detail: 'Token expired' } } }))
    .rejects.toMatchObject({ code: 'ERR_CANCELED' });
  expect(localStorage.getItem('token')).toBe('brand-two');
  expect(replace).not.toHaveBeenCalled();
});
