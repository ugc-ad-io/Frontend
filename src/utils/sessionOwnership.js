// A tab must never use another tab's new login while retaining its previous user UI.
const storedToken = () => { try { return localStorage.getItem('token'); } catch { return null; } };
let boundToken = storedToken();

export function setSessionToken(token) {
  if (token) localStorage.setItem('token', token);
  else localStorage.removeItem('token');
  boundToken = token || null;
}

const cancelled = (config) => Object.assign(new Error('Account session changed'), { code: 'ERR_CANCELED', config });

export function bindSessionRequest(config) {
  if (!String(config.url || '').includes('/api/')) return config;
  if (boundToken !== storedToken()) throw cancelled(config);
  config.__accountSession = String(config.headers?.Authorization || '').replace(/^Bearer\s+/i, '') || storedToken();
  return config;
}

export function rejectChangedSession(config) {
  if (config && Object.prototype.hasOwnProperty.call(config, '__accountSession')
      && config.__accountSession !== storedToken()) throw cancelled(config);
}

export function watchSessionChanges(onReset) {
  const sync = () => {
    if (boundToken === storedToken()) return;
    onReset();
    window.location.reload();
  };
  const storage = (event) => {
    if ((!event.storageArea || event.storageArea === localStorage) && (event.key === 'token' || event.key === null)) sync();
  };
  window.addEventListener('storage', storage);
  window.addEventListener('pageshow', sync);
  return () => { window.removeEventListener('storage', storage); window.removeEventListener('pageshow', sync); };
}
