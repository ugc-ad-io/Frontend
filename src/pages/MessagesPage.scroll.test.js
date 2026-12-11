import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import MessagesPage from './MessagesPage';
import { publishLiveUpdate } from '../lib/liveUpdates';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'brand', role: 'business', approval_status: 'approved' }, setUser: jest.fn() }) }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useSearchParams: () => [new URLSearchParams('conv=creator'), jest.fn()] }));
jest.mock('../components/BrandTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/BrandPageHead', () => () => null);
jest.mock('../components/ChatPopup', () => () => null);
jest.mock('../components/CreatorProfileModal', () => () => null);
jest.mock('../components/BrandProfileCard', () => () => null);
jest.mock('../components/RevisionRequestModal', () => ({ findContactInfo: () => null }));
jest.mock('../utils/safety', () => ({ useBlocked: () => new Set() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('live refresh preserves the position while reading older messages', async () => {
  let messages = [{ id: 'one', sender_id: 'creator', message: 'First message', timestamp: '2026-12-10T10:00:00Z' }];
  axios.get.mockImplementation(async (url) => ({ data: url.endsWith('/chat/creator') ? messages
    : url.includes('/conversations') ? [{ user_id: 'creator', nickname: 'Arushi' }]
      : url.includes('/wallet') ? { available_balance: 5000, chat_unlocked: true }
        : url.includes('/typing') ? { typing: false } : {} }));
  const frame = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((f) => { f(); return 1; });
  const host = document.createElement('div'); document.body.appendChild(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<MessagesPage />));
    const box = host.querySelector('.msg-messages');
    expect(box).not.toBeNull();
    Object.defineProperty(box, 'scrollHeight', { configurable: true, value: 1200 });
    Object.defineProperty(box, 'clientHeight', { configurable: true, value: 300 });
    box.scrollTop = 250;
    await act(async () => box.dispatchEvent(new Event('scroll', { bubbles: true })));
    messages = [...messages, { id: 'two', sender_id: 'creator', message: 'New message', timestamp: '2026-12-10T10:01:00Z' }];
    await act(async () => publishLiveUpdate());
    expect(box.textContent).toContain('New message');
    expect(box.scrollTop).toBe(250);
  } finally { await act(async () => root.unmount()); host.remove(); frame.mockRestore(); }
});
