jest.mock('axios', () => ({ get: jest.fn() }));
let auth;
let axios;
const config = { enabled: true, client_id: 'io.ugcad.web', redirect_uri: 'https://ugcad.io/auth' };
beforeEach(() => {
  if (!window.crypto) window.crypto = require('crypto').webcrypto;
  jest.isolateModules(() => { axios = require('axios'); auth = require('./webAppleAuth'); });
  window.AppleID = { auth: { init: jest.fn(), signIn: jest.fn() } };
});
afterEach(() => { delete window.AppleID; });

test('loads public runtime configuration without needing a frontend rebuild', async () => {
  axios.get.mockResolvedValue({ data: config });
  expect(await auth.prepareAppleWebSignIn()).toEqual(config);
  expect(await auth.prepareAppleWebSignIn()).toEqual(config);
  expect(axios.get).toHaveBeenCalledTimes(1);
  expect(axios.get).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/apple\/config$/));
});

test('popup verifies state and sends the token, role, nonce and first-login name', async () => {
  window.AppleID.auth.signIn.mockImplementation(async () => ({ authorization: { state: window.AppleID.auth.init.mock.calls[0][0].state, id_token: 'apple-jwt' }, user: { name: { firstName: 'Asha', lastName: 'Rao' } } }));
  const body = await auth.signInWithApple(config, 'business');
  const init = window.AppleID.auth.init.mock.calls[0][0];
  expect(init).toMatchObject({ clientId: 'io.ugcad.web', redirectURI: 'https://ugcad.io/auth', usePopup: true, scope: 'name email' });
  expect(init.state).toHaveLength(64);
  expect(init.nonce).toHaveLength(64);
  expect(init.state).not.toEqual(init.nonce);
  expect(body).toEqual({ identity_token: 'apple-jwt', role: 'business', nonce: init.nonce, full_name: 'Asha Rao' });
});

test('rejects an authorization response from a different popup session', async () => {
  window.AppleID.auth.signIn.mockResolvedValue({ authorization: { state: 'wrong-state', id_token: 'jwt' } });
  await expect(auth.signInWithApple(config, 'creator')).rejects.toThrow('could not be verified');
});

test('returning Apple users can sign in without Apple returning their name again', async () => {
  window.AppleID.auth.signIn.mockImplementation(async () => ({ authorization: { state: window.AppleID.auth.init.mock.calls[0][0].state, id_token: 'apple-jwt' } }));
  const body = await auth.signInWithApple(config, 'creator');
  expect(body.full_name).toBeUndefined();
  expect(body.identity_token).toBe('apple-jwt');
});

test('cancel is recognised and failed configuration can be retried', async () => {
  expect(auth.appleCancelled({ error: 'popup_closed_by_user' })).toBe(true);
  axios.get.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: config });
  await expect(auth.prepareAppleWebSignIn()).rejects.toThrow('offline');
  expect(await auth.prepareAppleWebSignIn()).toEqual(config);
});

test('unconfigured Apple sign-in does not load the external SDK', async () => {
  axios.get.mockResolvedValue({ data: { enabled: false } });
  expect(await auth.prepareAppleWebSignIn()).toBeNull();
  expect(window.AppleID.auth.init).not.toHaveBeenCalled();
});
