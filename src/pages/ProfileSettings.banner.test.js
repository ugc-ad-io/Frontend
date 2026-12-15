import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import ProfileSettings from './ProfileSettings';

const mockSetUser = jest.fn();
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'brand1', role: 'business', banner: '/uploads/banners/old.png', profile: {} }, setUser: mockSetUser, logout: jest.fn() }) }));
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../components/BrandTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/BrandPageHead', () => () => null);
jest.mock('../components/CreatorTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/DashboardLayout', () => ({ children }) => <div>{children}</div>);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('web brand profile settings previews and saves a banner immediately', async () => {
  axios.get.mockResolvedValue({ data: {} });
  axios.post.mockResolvedValue({ data: { banner: '/uploads/banners/new.png' } });
  window.scrollTo = jest.fn();
  window.matchMedia = jest.fn(() => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<ProfileSettings />));
    const edit = [...host.querySelectorAll('button')].find(button => button.textContent.includes('Edit profile'));
    await act(async () => edit.click());
    expect(host.querySelector('img[alt="Banner"]').getAttribute('src')).toContain('/uploads/banners/old.png');
    const input = host.querySelector('#banner-upload');
    Object.defineProperty(input, 'files', { value: [new File(['banner'], 'cover.png', { type: 'image/png' })] });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/profile/upload-banner'), expect.any(FormData), expect.any(Object));
    expect(host.querySelector('img[alt="Banner"]').getAttribute('src')).toContain('/uploads/banners/new.png');
    expect(mockSetUser.mock.calls.at(-1)[0]({ id: 'brand1' }).banner).toContain('/uploads/banners/new.png');
  } finally { await act(async () => root.unmount()); host.remove(); }
});
