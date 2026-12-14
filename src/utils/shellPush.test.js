import axios from 'axios';
import { registerPush } from './nativeBridge';
import { registerDevice, unregisterDevice, onTokenRefreshed } from './shellPush';

jest.mock('axios', () => ({ post: jest.fn(), delete: jest.fn() }));
jest.mock('./nativeBridge', () => ({ isShell: () => true, shellPlatform: () => 'android', shellVersion: () => '1',
  registerPush: jest.fn(), unregisterPushNative: jest.fn() }));
beforeEach(() => {
  axios.delete.mockResolvedValue({});
  unregisterDevice();
  jest.clearAllMocks();
  localStorage.clear();
  axios.post.mockResolvedValue({});
  axios.delete.mockResolvedValue({});
});
test('a delayed brand token callback cannot register after switching to creator', async () => {
  let resolveBrand;
  registerPush.mockImplementationOnce(() => new Promise((r) => { resolveBrand = r; }))
    .mockResolvedValueOnce({ ok: true, token: 'shared-device-token', platform: 'android' });
  localStorage.setItem('token', 'brand-session');
  const oldRequest = registerDevice('brand');
  localStorage.setItem('token', 'creator-session');
  await registerDevice('creator');
  resolveBrand({ ok: true, token: 'shared-device-token', platform: 'android' });
  expect(await oldRequest).toBe(false);
  expect(axios.post).toHaveBeenCalledTimes(1);
  expect(axios.post.mock.calls[0][2].headers.Authorization).toBe('Bearer creator-session');
});
test('logout cancels an in-flight registration and ignores refresh while signed out', async () => {
  let finish;
  registerPush.mockImplementationOnce(() => new Promise((r) => { finish = r; }));
  localStorage.setItem('token', 'brand-session');
  const oldRequest = registerDevice('brand');
  unregisterDevice();
  localStorage.removeItem('token');
  finish({ ok: true, token: 'old-token' });
  expect(await oldRequest).toBe(false);
  await onTokenRefreshed({ token: 'refreshed-token' });
  expect(axios.post).not.toHaveBeenCalled();
});
test('a failed registration can retry for the same user', async () => {
  localStorage.setItem('token', 'creator-session');
  registerPush.mockResolvedValue({ ok: true, token: 'new-token', platform: 'android' });
  axios.post.mockRejectedValueOnce(new Error('offline'));
  expect(await registerDevice('creator')).toBe(false);
  expect(await registerDevice('creator')).toBe(true);
});
