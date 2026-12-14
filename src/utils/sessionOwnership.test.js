import { bindSessionRequest, rejectChangedSession, setSessionToken, watchSessionChanges } from './sessionOwnership';

beforeEach(() => setSessionToken(null));

test('another tab changing the login blocks requests from the previous account UI', () => {
  setSessionToken('creator-one');
  localStorage.setItem('token', 'brand-two'); // storage is shared; React has not re-rendered yet.
  expect(() => bindSessionRequest({ url: '/api/notifications/my-notifications', headers: {} }))
    .toThrow('Account session changed');
});

test.each(['brand-two', 'creator-two', null])('late notification response is rejected after switching to %s', (nextToken) => {
  setSessionToken('creator-one');
  const request = bindSessionRequest({ url: '/api/notifications/my-notifications', headers: {} });
  setSessionToken(nextToken);
  expect(() => rejectChangedSession(request)).toThrow('Account session changed');
});

test('an explicit local login activates the new session and can read its notifications', () => {
  setSessionToken('brand-two');
  const request = bindSessionRequest({ url: '/api/notifications/my-notifications', headers: {} });
  expect(() => rejectChangedSession(request)).not.toThrow();
});

test('storage change clears the displayed account and reloads before using another login', () => {
  setSessionToken('creator-one');
  const previous = window.location;
  delete window.location;
  window.location = { reload: jest.fn() };
  const reset = jest.fn();
  const stop = watchSessionChanges(reset);
  localStorage.setItem('token', 'brand-two');
  window.dispatchEvent(new StorageEvent('storage', { key: 'token', oldValue: 'creator-one', newValue: 'brand-two' }));
  expect(reset).toHaveBeenCalledTimes(1);
  expect(window.location.reload).toHaveBeenCalledTimes(1);
  stop();
  window.location = previous;
});
