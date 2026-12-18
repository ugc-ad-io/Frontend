import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { apiErrorMessage } from '../utils/apiError';
import './PickupAddress.css';
import { indianPhone } from '../utils/inputValidators';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;
const EMPTY = { full_name: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', country: 'India' };
const FIELDS = [['full_name', 'Full name'], ['phone', 'Phone'], ['line1', 'Address line 1'], ['line2', 'Address line 2 (optional)'], ['city', 'City'], ['state', 'State'], ['pincode', 'Pincode']];
const valid = address => ['full_name', 'phone', 'line1', 'city', 'state', 'pincode'].every(key => String(address?.[key] || '').trim())
  && /^\d{10}$/.test(String(address?.phone || '')) && /^\d{6}$/.test(String(address?.pincode || ''));

export default function PickupAddress({ campaignId, creatorId, onChange }) {
  const [address, setAddress] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const callback = useRef(onChange);
  callback.current = onChange;
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    axios.get(`${API}/shipping/address`, { params: { campaign_id: campaignId, creator_id: creatorId } }).then(({ data }) => {
      if (!alive) return;
      const savedAddress = valid(data.address) ? data.address : null;
      const candidate = savedAddress || { ...EMPTY, ...data.account_address, phone: indianPhone(data.account_address?.phone) };
      setAddress({ ...EMPTY, ...candidate });
      setEditing(!savedAddress);
    }).catch(e => { if (alive) setError(apiErrorMessage(e, 'Could not load pickup address.')); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [campaignId, creatorId, retry]);
  useEffect(() => {
    callback.current?.(!loading && !error && !editing && valid(address) ? address : null);
  }, [address, loading, error, editing]);

  return <section className="pickup-address" aria-label="Pickup address">
    <div className="pickup-address-head"><strong>Pickup address</strong>
      {!loading && !error && !editing && <button type="button" onClick={() => setEditing(true)}>Change address</button>}
    </div>
    {loading ? <p>Loading address…</p> : error ? <p role="alert">{error} <button type="button" onClick={() => setRetry(value => value + 1)}>Try again</button></p>
      : editing ? <div className="pickup-address-fields">
        {FIELDS.map(([key, label]) => <label key={key} className={key.startsWith('line') ? 'pickup-address-wide' : ''}>{label}
          <input required={key !== 'line2'} value={address[key]} inputMode={['phone', 'pincode'].includes(key) ? 'numeric' : undefined}
            onChange={event => { const value = key === 'phone' ? indianPhone(event.target.value) : key === 'pincode' ? event.target.value.replace(/\D/g, '').slice(0, 6) : event.target.value; setAddress(current => ({ ...current, [key]: value })); }} />
        </label>)}
        {valid(address) && <button type="button" onClick={() => setEditing(false)}>Done</button>}
      </div> : <p><strong>{address.full_name} · {address.phone}</strong><br />
        {[address.line1, address.line2, address.city, address.state, address.pincode, address.country].filter(Boolean).join(', ')}
      </p>}
  </section>;
}
