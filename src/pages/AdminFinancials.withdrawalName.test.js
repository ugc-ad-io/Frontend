import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AdminFinancials from './AdminFinancials';
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'admin', role: 'admin' } }) }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../components/AdminLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../lib/useIsPhone', () => () => false);
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: (...args) => require('react').useEffect(...args) }));

test('desktop withdrawals table shows the creator name, not the raw user id', async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const rows = [{ id: 'w1', user_id: '0d30a066-81d9', creator_name: 'Arushi Khare', amount: 2500, payment_method: 'upi', status: 'pending' }];
  axios.get.mockImplementation((url) => Promise.resolve({ data: url.includes('/admin/withdrawals?') ? rows : null }));
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(<AdminFinancials />));
    const row = container.querySelector('[data-testid="fin-withdrawal-w1"]');
    expect(row.textContent).toContain('Arushi Khare');
    expect(row.textContent).not.toContain('0d30a066');
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
