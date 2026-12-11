import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AppleLogo } from './NativeSocialButtons';
import { appleCancelled, prepareAppleWebSignIn, signInWithApple } from '../utils/webAppleAuth';
import './NativeSocialButtons.css';

export default function WebAppleSignIn({ role, onAuthorized, busy, beforeSignIn }) {
  const [config, setConfig] = useState(null);
  const [status, setStatus] = useState('loading');
  const [signingIn, setSigningIn] = useState(false);
  const active = useRef(false);
  const lock = useRef(false);
  const prepare = async () => {
    setStatus('loading');
    try {
      const value = await prepareAppleWebSignIn();
      if (active.current) { setConfig(value); setStatus(value ? 'ready' : 'unavailable'); }
    } catch { if (active.current) setStatus('error'); }
  };
  useEffect(() => { active.current = true; prepare(); return () => { active.current = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const signIn = async () => {
    if (busy || lock.current || (beforeSignIn && !beforeSignIn())) return;
    if (status === 'error') { await prepare(); return; }
    if (!config) return;
    lock.current = true; setSigningIn(true);
    try {
      const body = await signInWithApple(config, role);
      if (active.current) await onAuthorized(body);
    } catch (error) {
      if (active.current && !appleCancelled(error)) toast.error(error?.error === 'popup_blocked_by_browser'
        ? 'Allow pop-ups for UGCad, then try Apple sign-in again.'
        : error instanceof Error ? error.message : 'Apple sign-in failed. Please try again.');
    } finally { lock.current = false; if (active.current) setSigningIn(false); }
  };
  return <div className="ugc-web-apple">
    <button type="button" className="ugc-social-btn is-apple" onClick={signIn} disabled={busy || signingIn || status === 'loading' || status === 'unavailable'} data-testid="apple-web-signin-btn"><AppleLogo /><span>{signingIn ? 'Connecting to Apple…' : status === 'error' ? 'Retry Apple sign-in' : 'Continue with Apple'}</span></button>
    {status === 'unavailable' && <small>Apple sign-in is currently unavailable.</small>}
  </div>;
}
