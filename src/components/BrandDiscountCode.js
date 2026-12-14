import { useEffect, useId, useRef, useState } from 'react';
import axios from 'axios';
import { apiErrorMessage } from '../utils/apiError';
import '../styles/brand-discount-code.css';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api/sales/brand-discount`;

export default function BrandDiscountCode() {
  const id = useId();
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  useEffect(() => {
    let active = true;
    axios.get(API).then(res => { if (active) setDiscount(res.data); })
      .catch(() => { /* The entry form remains available if status cannot load. */ });
    return () => { active = false; };
  }, []);
  const apply = async event => {
    event.preventDefault();
    if (saving.current || !code.trim()) return;
    saving.current = true; setBusy(true); setError('');
    try {
      const res = await axios.post(API, { code: code.trim().toUpperCase() });
      setDiscount(res.data); setCode('');
    } catch (e) { setError(apiErrorMessage(e, 'Could not apply this code. Please try again.')); }
    finally { saving.current = false; setBusy(false); }
  };
  return <section className="brand-discount" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Platform fee discount</h2>
    <p>Have an approved discount code? Enter it here to activate your offer.</p>
    {discount?.active && <p className="brand-discount-active" role="status">Active: {discount.discount_percent}% off the UGCAD platform fee{discount.discount_code ? ` - ${discount.discount_code}` : ''}.</p>}
    <form onSubmit={apply}>
      <label htmlFor={id}>Discount code</label>
      <div className="brand-discount-controls"><input id={id} autoComplete="off" placeholder="Enter discount code" maxLength={80} required value={code} onChange={event => setCode(event.target.value.toUpperCase())} disabled={busy} aria-describedby={error ? `${id}-error` : undefined} aria-invalid={Boolean(error)} />
        <button type="submit" disabled={busy || !code.trim()}>{busy ? 'Applying...' : 'Apply code'}</button></div>
      {error && <p id={`${id}-error`} role="alert">{error}</p>}
    </form>
    <small>The discount reduces the platform fee on future activity. It does not add wallet funds.</small>
  </section>;
}
