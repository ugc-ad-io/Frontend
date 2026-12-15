import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import Campaigns from './Campaigns';

let mockInitialSearch = '';
jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../../../App', () => ({ useAuth: () => ({ user: { id: 'brand', role: 'business', approval_status: 'approved' } }) }));
jest.mock('../../../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
jest.mock('../../shell/AppShell', () => ({ children }) => <div>{children}</div>);
jest.mock('../../shell/useAppBack', () => ({ useAppBack: () => {}, afterSheetClosed: fn => fn() }));
jest.mock('react-router-dom', () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => {
    const [params, setParams] = require('react').useState(() => new URLSearchParams(mockInitialSearch));
    return [params, setParams];
  },
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const click = element => act(async () => element.click());
const change = (label, value) => act(async () => {
  const select = document.querySelector(`select[aria-label="${label}"]`);
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
});
const button = text => [...document.querySelectorAll('button')].find(el => el.textContent.trim() === text);
async function mount() {
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<Campaigns />));
  return { host, close: async () => { await act(async () => root.unmount()); host.remove(); } };
}
beforeEach(() => {
  mockInitialSearch = 'app=1&status=progress&q=Serum';
  axios.get.mockResolvedValue({ data: [
    { id: 'one', business_id: 'brand', title: 'Serum reel', status: 'in_progress', product_category: 'Beauty', video_format: 'Reel', selected_creators: ['creator'], bids: [{ creator_id: 'creator', creator_name: 'Anuj', creator_photo: '/uploads/anuj.jpg' }] },
    { id: 'two', business_id: 'brand', title: 'Serum demo', status: 'in_progress', product_category: 'Health', video_format: 'Demo' },
    { id: 'three', business_id: 'brand', title: 'Other draft', status: 'draft' },
  ] });
});

test('app filters apply together with search and status; clear keeps search; show all resets every constraint', async () => {
  const { host, close } = await mount();
  try {
    expect(host.querySelector('.campaign-creator-profiles img').src).toContain('/uploads/anuj.jpg');
    await click(host.querySelector('.ap-cp-filterbtn'));
    await change('Category', 'Beauty');
    await change('Creator', 'assigned');
    await click(button('Apply filters'));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(host.querySelectorAll('.ap-cp-camp')).toHaveLength(1);
    expect(host.textContent).toContain('Serum reel');
    expect(host.querySelector('.ap-cp-filtercount').textContent).toBe('2');
    await click(host.querySelector('.ap-cp-filterbtn'));
    await change('Video format', 'Demo');
    await click(button('Apply filters'));
    expect(host.textContent).toContain('No campaigns match these filters.');
    expect(host.textContent).not.toContain('No campaigns yet');
    await click(button('Clear filters'));
    expect(host.querySelectorAll('.ap-cp-camp')).toHaveLength(2);
    expect(host.querySelector('input').value).toBe('Serum');
    await click(host.querySelector('.ap-cp-filterbtn'));
    await change('Creator', 'unassigned');
    await click(button('Apply filters'));
    expect(host.textContent).not.toContain('Serum reel');
    expect(host.textContent).toContain('Serum demo');
    await click(host.querySelector('.ap-cp-filterbtn'));
    await change('Category', 'Beauty');
    await click(button('Apply filters'));
    await click(button('Show all campaigns'));
    expect(host.querySelectorAll('.ap-cp-camp')).toHaveLength(3);
    expect(host.querySelector('input').value).toBe('');
  } finally { await close(); }
});

test('URL filters are restored, and closing unapplied edits keeps the active selection', async () => {
  mockInitialSearch += '&category=Beauty&format=Reel&assignment=assigned';
  const { host, close } = await mount();
  try {
    expect(host.querySelectorAll('.ap-cp-camp')).toHaveLength(1);
    await click(host.querySelector('.ap-cp-filterbtn'));
    expect(document.querySelector('[aria-label="Category"]').value).toBe('Beauty');
    await change('Category', 'Health');
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(host.textContent).toContain('Serum reel');
    await click(host.querySelector('.ap-cp-filterbtn'));
    expect(document.querySelector('[aria-label="Category"]').value).toBe('Beauty');
    await click(button('Clear filters'));
    await click(button('Apply filters'));
    expect(host.querySelectorAll('.ap-cp-camp')).toHaveLength(2);
    expect(host.querySelector('.ap-cp-filtercount')).toBeNull();
  } finally { await close(); }
});
