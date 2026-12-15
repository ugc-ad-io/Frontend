import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import ShippingChargeSummary, { useShippingQuote } from './ShippingChargeSummary';

jest.mock('axios', () => ({ post: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('shows demo deduction, sends the confirmed quote, and discards it after package changes', async () => {
  let checkout;
  let setForm;
  function Harness() {
    const [form, update] = useState({ description: 'Box', weight: '0.5', pincode: '110017' });
    setForm = update;
    checkout = useShippingQuote(form, 'campaign~creator');
    return <ShippingChargeSummary quote={checkout.quote} />;
  }
  axios.post.mockResolvedValueOnce({ data: { id: 'quote', amount: 42.01, wallet_balance: 500, sufficient_balance: true, is_test: true } });
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Harness />));
    await act(async () => checkout.getQuote());
    expect(host.textContent).toContain('42.01');
    expect(host.textContent).toContain('will be deducted from your brand wallet');
    expect(host.textContent).toContain('No real courier booking');
    expect(axios.post).toHaveBeenCalledTimes(1);
    axios.post.mockResolvedValueOnce({ data: {} });
    await checkout.submitRequest();
    expect(axios.post.mock.calls[1][0]).toMatch(/campaign~creator\/request-shipment$/);
    expect(axios.post.mock.calls[1][1].quote_id).toBe('quote');
    await act(async () => setForm(prev => ({ ...prev, weight: '2' })));
    expect(checkout.quote).toBeNull();
    await expect(checkout.submitRequest()).rejects.toThrow('Fetch the shipping price');
    expect(axios.post).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => root.unmount());
  }
});
