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
      {quote ? <>
        <strong>Estimated delivery charge: {shippingMoney(quote.amount)}</strong>
        <div>{shippingMoney(quote.amount)} will be deducted from your brand wallet when you request the shipment.</div>
        <div>Wallet balance: {shippingMoney(quote.wallet_balance)}</div>
        {quote.is_test ? <small>Demo mode: your demo wallet is charged. No real courier booking or pickup.</small> : <small>Live delivery. Final courier charges may vary after package measurement.</small>}
        {!quote.sufficient_balance && <div role="alert">Add funds to your brand wallet, then refresh the shipping estimate to continue. <a href="/dashboard/business/wallet">Add funds</a></div>}
      </> : <>
        <strong>Delivery charge</strong>
        <div>The delivery charge will be deducted from your brand wallet. Get the shipping price to see the amount before requesting shipment.</div>
        <small>Demo shipments deduct from the demo wallet without booking a real courier.</small>
      </>}
      {onRefresh && <div><button type="button" onClick={onRefresh} disabled={busy}>{quote ? 'Refresh shipping estimate' : 'Check shipping estimate'}</button></div>}
    </div>
  );
}
