import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { apiErrorMessage } from '../utils/apiError';
import { copyText } from '../utils/copyText';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api/sales/demo-login`;

export default function SalesDemoLogin({ canEdit = false }) {
  const [credentials, setCredentials] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setError('');
    try { setCredentials((await axios.get(API)).data); }
    catch (e) { setError(apiErrorMessage(e, 'Could not load the demo brand login')); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const copy = async (value, label) => {
    try { await copyText(value); toast.success(`${label} copied`); }
    catch { toast.error('Could not copy. Select and copy the field manually.'); }
  };
  const save = async e => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await axios.put(API, { email: email.trim(), password });
      setCredentials({ email: email.trim().toLowerCase(), password });
      setEditing(false); setPassword(''); setVisible(false);
      toast.success('Shared demo brand login saved');
    } catch (e) { toast.error(apiErrorMessage(e, 'Could not save the demo brand login')); }
    finally { setSaving(false); }
  };
  return <section className="sales-panel sales-demo-login" aria-label="Demo brand login">
    <div className="sales-panel-head"><h2>Demo brand</h2>{canEdit && !editing && credentials && <button className="sales-button" onClick={() => { setEmail(credentials.email || ''); setPassword(credentials.password || ''); setEditing(true); }}> {credentials.email ? 'Edit login' : 'Set login'}</button>}</div>
    <p className="sales-note">One shared brand account for everyone on the sales team.</p>
    {error ? <p role="alert">{error} <button className="sales-link" onClick={load}>Retry</button></p> : !credentials ? <p role="status">Loading demo brand login…</p> : editing ?
      <form onSubmit={save} className="sales-demo-form">
        <p className="sales-note">Enter an existing demo brand account's login. Saving here shares its credentials with the team.</p>
        <label className="sales-field"><span>Demo brand email</span><input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} autoComplete="off" /></label>
        <label className="sales-field"><span>Demo brand password</span><input type="password" required maxLength={256} value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" /></label>
        <div className="sales-actions"><button type="submit" className="sales-button primary" disabled={saving}>{saving ? 'Saving…' : 'Save shared login'}</button><button type="button" className="sales-button" disabled={saving} onClick={() => { setEditing(false); setPassword(''); }}>Cancel</button></div>
      </form> : credentials.email && credentials.password ? <>
        <div className="sales-demo-fields">
          <label className="sales-field"><span>Email</span><input readOnly value={credentials.email} autoComplete="off" /></label>
          <button className="sales-button" onClick={() => copy(credentials.email, 'Email')}><Copy size={16} />Copy email</button>
          <label className="sales-field"><span>Password</span><input readOnly type={visible ? 'text' : 'password'} value={credentials.password} autoComplete="off" /></label>
          <div className="sales-actions"><button className="sales-button" onClick={() => setVisible(v => !v)} aria-pressed={visible}>{visible ? 'Hide password' : 'Show password'}</button><button className="sales-button" onClick={() => copy(credentials.password, 'Password')}><Copy size={16} />Copy password</button></div>
        </div>
      </> : <p className="sales-note">{canEdit ? 'Set the shared demo brand email and password for your team.' : 'The Super Admin has not added the shared demo brand login yet.'}</p>}
  </section>;
}
