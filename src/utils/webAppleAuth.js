import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;
const SCRIPT = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js';
let scriptPromise;
let configPromise;

export function loadAppleScript() {
  if (window.AppleID?.auth) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT; script.async = true;
    const timer = setTimeout(() => failed(), 15000);
    const failed = () => { clearTimeout(timer); script.remove(); scriptPromise = null; reject(new Error('Apple sign-in could not load. Please try again.')); };
    script.onerror = failed;
    script.onload = () => { clearTimeout(timer); if (window.AppleID?.auth) resolve(); else failed(); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export async function prepareAppleWebSignIn() {
  if (!configPromise) configPromise = axios.get(`${API}/auth/apple/config`).then(({ data }) => data).catch((error) => { configPromise = null; throw error; });
  const config = await configPromise;
  if (!config.enabled) return null;
  await loadAppleScript();
  return config;
}

const randomToken = () => Array.from(window.crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('');
export const appleCancelled = (error) => ['popup_closed_by_user', 'user_cancelled_authorize', 'access_denied'].includes(error?.error || error?.code);

export async function signInWithApple(config, role) {
  const state = randomToken(); const nonce = randomToken();
  window.AppleID.auth.init({ clientId: config.client_id, redirectURI: config.redirect_uri, scope: 'name email', state, nonce, usePopup: true });
  // Called directly from the click after the SDK is prepared: browsers retain
  // the user gesture needed to open Apple's popup.
  const response = await window.AppleID.auth.signIn();
  if (response?.authorization?.state !== state || !response.authorization.id_token) throw new Error('Apple sign-in could not be verified. Please try again.');
  const name = response.user?.name;
  const fullName = [name?.firstName, name?.lastName].filter(Boolean).join(' ').trim();
  return { identity_token: response.authorization.id_token, role, nonce, ...(fullName ? { full_name: fullName } : {}) };
}
