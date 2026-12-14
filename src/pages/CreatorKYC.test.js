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
