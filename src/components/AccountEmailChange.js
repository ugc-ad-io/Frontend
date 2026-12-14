import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { useAuth } from '../App';
import { apiErrorMessage } from '../utils/apiError';
import { setSessionToken } from '../utils/sessionOwnership';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;

export default function AccountEmailChange() {
  const { user, setUser } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const run = async (confirm) => {
    setBusy(true);
    try {
      const { data } = await axios.post(`${API}/auth/email/${confirm ? 'confirm' : 'request'}`, {
        email: confirm ? sentTo : email.trim(), ...(confirm ? { code } : {}),
      });
      if (confirm) {
        setSessionToken(data.token);
        setUser?.(current => ({ ...current, email: data.email }));
        setOpen(false); setSentTo(''); setCode('');
        toast.success('Login email updated');
      } else { setSentTo(email.trim()); toast.success('Verification code sent'); }
    } catch (error) { toast.error(apiErrorMessage(error, 'Could not update your email')); }
    finally { setBusy(false); }
  };
  return <section className="account-email-change" style={{ margin: '16px 0', padding: 16, border: '1px solid #e2e3f3', borderRadius: 12 }}>
    <strong>Login email</strong>
    <p style={{ margin: '8px 0', overflowWrap: 'anywhere' }}>{user?.email}</p>
    {!open ? <button type="button" className="bui-btn ap-btn" onClick={() => { setOpen(true); setEmail(user?.email || ''); }}>Change email</button> : <>
      <label htmlFor="account-new-email">New work email</label>
      <input id="account-new-email" type="email" autoComplete="email" className="ap-input su-input" value={email} disabled={busy || !!sentTo} onChange={e => setEmail(e.target.value)} />
      {sentTo && <><p>Enter the code sent to {sentTo}.</p><label htmlFor="account-email-code">Verification code</label><input id="account-email-code" className="ap-input su-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /></>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <button type="button" className="bui-btn ap-btn" disabled={busy || (sentTo ? code.length !== 6 : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))} onClick={() => run(!!sentTo)}>{busy ? 'Please wait…' : sentTo ? 'Verify and update email' : 'Send verification code'}</button>
        <button type="button" className="bui-btn bui-btn--ghost ap-btn" disabled={busy} onClick={() => { setOpen(false); setSentTo(''); setCode(''); }}>Cancel</button>
      </div>
    </>}
  </section>;
}
