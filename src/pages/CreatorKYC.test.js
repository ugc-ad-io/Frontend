import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import CreatorKYC from './CreatorKYC';

jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator', approval_status: 'approved' }, logout: jest.fn() }) }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useLocation: () => ({ pathname: '/kyc', search: '' }) }));
jest.mock('axios', () => ({ get: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test.each(['not_submitted', 'pending', 'verified', 'rejected'])('KYC page renders with its full header and layout: %s', async status => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.endsWith('/kyc/me') ? { status } : url.includes('unread-count') ? { count: 0 } : [] }));
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await act(async () => { root.render(<CreatorKYC />); });
    expect(host.textContent).toContain('Get paid');
    if (status === 'not_submitted' || status === 'rejected') expect(host.querySelector('#kyc-form')).not.toBeNull();
    if (status === 'pending') expect(host.textContent).toContain('Under review');
    if (status === 'verified') expect(host.textContent).toContain('Your identity is confirmed');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

test.each([
  ['found', () => Promise.resolve({ data: { city: 'Thane', state: 'Maharashtra' } }), 'filled automatically', 'Thane'],
  ['unknown', () => Promise.reject({ response: { status: 404 } }), 'Pincode not found', ''],
  ['lookup down', () => Promise.reject({ response: { status: 503 } }), 'lookup is unavailable', ''],
])('pincode lookup: %s', async (_, reply, hint, city) => {
  axios.get.mockImplementation(url => (url.includes('/pincode/400701') ? reply()
    : Promise.resolve({ data: url.endsWith('/kyc/me') ? { status: 'not_submitted' } : url.includes('unread-count') ? { count: 0 } : [] })));
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await act(async () => { root.render(<CreatorKYC />); });
    const pin = host.querySelector('input[placeholder="6 digits"]');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(pin, '400701');
      pin.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(host.textContent).toContain(hint);
    if (city) expect([...host.querySelectorAll('input')].some(i => i.value === city)).toBe(true);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
