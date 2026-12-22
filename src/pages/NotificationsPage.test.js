import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import NotificationsPage from './NotificationsPage';

jest.mock('axios', () => ({ get: jest.fn(), patch: jest.fn(), post: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator' } }) }));
jest.mock('../components/CreatorTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/BrandTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/CreatorPageHead', () => () => null);
jest.mock('../components/BrandPageHead', () => () => null);
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect, publishLiveUpdate: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }));
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test.each(['/creator-dashboard', null])('web creator notification at %s opens the campaign even if read update fails', async link => {
  axios.get.mockResolvedValue({ data: [{ id: 'notice', user_id: 'creator', title: 'Edited file required', campaign_id: 'c1', link, created_at: new Date().toISOString() }] });
  axios.patch.mockRejectedValue({});
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<NotificationsPage />));
    expect(host.textContent).toContain('Open');
    await act(async () => host.querySelector('.cui-n-row').click());
    expect(mockNavigate).toHaveBeenCalledWith('/my-deals?campaign=c1');
  } finally {
    await act(async () => root.unmount());
  }
});
