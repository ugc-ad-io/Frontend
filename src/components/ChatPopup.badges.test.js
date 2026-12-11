import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import ChatPopup from './ChatPopup';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'brand', role: 'business' } }) }));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
jest.mock('../pages/PlanBrief', () => () => null);
jest.mock('./CreatorProfileModal', () => () => null);
jest.mock('./RevisionRequestModal', () => ({ findContactInfo: () => null }));
jest.mock('./SafetyMenu', () => () => null);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('popup hydrates creator badges even when its opener already supplied name and photo', async () => {
  axios.get.mockImplementation(async (url) => ({ data: url.includes('/profile/')
    ? { nickname: 'Deshna', kyc_verified: true, level: 3 } : [] }));
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<ChatPopup user={{ id: 'creator', name: 'Deshna', photo: 'https://example.com/photo.jpg' }} onClose={() => {}} />));
    const header = host.querySelector('.cpop-head');
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/profile/creator'));
    expect(header.querySelector('[aria-label="Identity verified"]')).not.toBeNull();
    expect(header.textContent).toContain('Level 1');
  } finally { await act(async () => root.unmount()); }
});
