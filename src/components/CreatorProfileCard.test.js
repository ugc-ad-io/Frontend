import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import BrandCreatorProfile from './BrandCreatorProfile';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'brand', role: 'business' } }) }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('./SafetyMenu', () => () => null);
jest.mock('../utils/savedCreators', () => ({ useSavedCreatorIds: () => new Set(), toggleSavedCreator: jest.fn() }));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('inside full profile uses the same banner card with working brief/message actions', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  axios.get.mockImplementation(async (url) => ({ data: url.includes('/profile/') ? {
    id: 'creator', first_name: 'Arushi', public_creator_id: 'UGC-42', kyc_verified: true,
    deliverables_completed: 5,
    profile: { banner: '/leaf-banner.jpg', profile_photo: '/arushi.jpg', languages: ['English', 'Hindi'], city: 'Indore',
      content_categories: ['fashion', 'beauty'], rate_card: { expected_payout: 1800 }, delivery_days: 4 },
  } : [] }));
  const begin = jest.fn(), message = jest.fn();
  const host = document.createElement('div'); document.body.appendChild(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<BrandCreatorProfile id="creator" onBegin={begin} onMessage={message} />));
    const card = host.querySelector('.creator-profile-card');
    expect(card.querySelector('h1').textContent).toBe('Arushi');
    expect(card.querySelector('.cpc-banner img').getAttribute('src')).toContain('/leaf-banner.jpg');
    expect(card.textContent).toContain('5 deliverables');
    expect(card.textContent).toContain('2 languages');
    expect(card.textContent).toContain('Fashion, Beauty');
    expect(card.textContent).toContain('₹1,800');
    expect(card.textContent).toContain('4 days');
    await act(async () => [...card.querySelectorAll('button')].find((b) => b.textContent === 'Send a brief').click());
    await act(async () => [...card.querySelectorAll('button')].find((b) => b.textContent === 'Send message').click());
    expect(begin).toHaveBeenCalledTimes(1);
    expect(message).toHaveBeenCalledTimes(1);
  } finally { await act(async () => root.unmount()); host.remove(); }
});
