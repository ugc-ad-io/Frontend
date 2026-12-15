import { useState } from 'react';
import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;
export const shippingMoney = (amount) => Number(amount || 0).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });

export const shippingRequest = (form) => ({
  description: form.description, weight: Number(form.weight),
  dimensions: Object.fromEntries(['length', 'width', 'height'].map(key => [key, form[key] ? Number(form[key]) : null])),
  pickup_address: Object.fromEntries(['full_name', 'phone', 'line1', 'line2', 'city', 'state', 'pincode', 'country'].map(key => [key, key === 'country' ? 'India' : form[key] || ''])),
});

export function useShippingQuote(form, dealId) {
  const [saved, setSaved] = useState(null);
  const payload = shippingRequest(form);
  const key = JSON.stringify([dealId, payload]);
  const quote = saved?.key === key ? saved.quote : null;
  const getQuote = async () => {
    const { data } = await axios.post(`${API}/deals/${dealId}/shipping-quote`, payload);
    setSaved({ key, quote: data });
  };
  const submitRequest = async () => {
    if (!quote) throw new Error('Fetch the shipping price before confirming.');
    try { return await axios.post(`${API}/deals/${dealId}/request-shipment`, { ...payload, quote_id: quote.id }); }
    catch (error) {
      if ([402, 409].includes(error?.response?.status)) setSaved(null);
      throw error;
    }
  };
  return { quote, getQuote, submitRequest };
}

export default function ShippingChargeSummary({ quote, onRefresh, busy }) {
  return (
    <div role="status" style={{ padding: 14, border: '1px solid #d9dcf0', borderRadius: 12, background: '#f5f5ff', color: '#07074e', fontSize: 14, lineHeight: 1.6 }}>
      <strong>Shipping price: {quote ? shippingMoney(quote.amount) : 'Not calculated yet'}</strong>
      <div>{quote ? `${shippingMoney(quote.amount)} will be deducted from your brand wallet.` : 'Enter product details to get the price. Delivery charges are deducted from your wallet.'}</div>
      {quote?.is_test && <small>Demo: No real courier booking.</small>}
      {quote && !quote.sufficient_balance && <div role="alert">Insufficient wallet balance. <a href="/dashboard/business/wallet">Add funds</a></div>}
      {quote && onRefresh && <button type="button" onClick={onRefresh} disabled={busy}>Refresh price</button>}

    </div>
  );
}
