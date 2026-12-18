import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import BrandCreatorProfile from './BrandCreatorProfile';
import VideoViewer from '../app/brandkit/VideoViewer';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'brand', role: 'business' } }) }));
jest.mock('../utils/savedCreators', () => ({ useSavedCreatorIds: () => new Set(), toggleSavedCreator: jest.fn() }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useLocation: () => ({ pathname: '/' }) }));
jest.mock('./BrandPageHead', () => () => null);
jest.mock('./BackButton', () => () => null);
jest.mock('./SafetyMenu', () => () => null);
jest.mock('./CreatorProfileCard', () => () => null);

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => {
  window.matchMedia = jest.fn(() => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

const expectProtected = (video) => {
  expect(video.getAttribute('controlslist')).toContain('nodownload');
  expect(video.getAttribute('controlslist')).toContain('nofullscreen');
  const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  act(() => { video.dispatchEvent(menu); });
  expect(menu.defaultPrevented).toBe(true);
};

test('web: a review clip is watermarked as a thumbnail and when opened', async () => {
  axios.get.mockImplementation((url) => Promise.resolve({ data:
    url.includes('/reviews/creator/') ? [{ id: 'r1', campaign_id: 'c1', reviewer_id: 'b1', rating: 5, review: 'good' }]
      : url.includes('/campaigns/') ? { id: 'c1', work_submission: { work_files: ['https://media/work.mp4'] } }
        : { id: 'creator', profile: {}, portfolio: [] } }));
  await act(async () => root.render(<BrandCreatorProfile id="creator" />));
  const thumb = host.querySelector('.bui-pf-rev-clip');
  expect(thumb.querySelector('.bui-pf-wmtile')).not.toBeNull();
  await act(async () => thumb.click());
  const player = document.querySelector('.bui-pf-lb-media');
  expect(player.querySelector('.bui-pf-wmtile')).not.toBeNull();
  expectProtected(player.querySelector('video'));
});

test('phone: only a watermarked video is tiled and locked down', async () => {
  await act(async () => root.render(<VideoViewer items={[{ src: 'https://media/a.mp4', watermark: true }]} onClose={() => {}} />));
  expect(document.querySelector('.ap-vv-wmtile')).not.toBeNull();
  expectProtected(document.querySelector('.ap-vv video'));
  await act(async () => root.render(<VideoViewer items={[{ src: 'https://media/b.mp4' }]} onClose={() => {}} />));
  expect(document.querySelector('.ap-vv-wmtile')).toBeNull();
  expect(document.querySelector('.ap-vv video').hasAttribute('controlslist')).toBe(false);
});
