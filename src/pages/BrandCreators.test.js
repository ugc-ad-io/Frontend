import fs from 'fs';
import path from 'path';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import BrandCreators, { ReelCard } from './BrandCreators';

// Browse Creators: card shows the FULL name + price, and the "preferred" collection wording.
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
jest.mock('../components/BrandTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/ChatPopup', () => () => null);
jest.mock('../components/NotificationBell', () => () => null);
jest.mock('../components/CreatorProfileModal', () => ({ CreatorProfileContent: ({ id }) => <div data-profile-id={id}>Creator profile card</div> }));
let mockSearch = '';
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useSearchParams: () => [new URLSearchParams(mockSearch), jest.fn()],
  Link: ({ children, to, ...rest }) => <a href={typeof to === 'string' ? to : (to.search || '')} {...rest}>{children}</a>,
}));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
jest.mock('../utils/savedCreators', () => ({
  useSavedCreatorIds: () => new Set(),
  toggleSavedCreator: jest.fn(() => Promise.resolve(true)),
}));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const creators = [
  { id: 'c1', first_name: 'Devanshika', categories: ['fashion', 'beauty', 'home'], budget_range: '2000', ugcad_approved: true, deliverables_completed: 7 },
  { id: 'c2', first_name: 'Asha', categories: ['food'], ugcad_approved: false, deliverables_completed: 3 },
];

async function mount() {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<BrandCreators />));
  return { host, done: async () => { await act(async () => root.unmount()); host.remove(); } };
}

beforeAll(() => {
  window.matchMedia = window.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
  window.IntersectionObserver = window.IntersectionObserver || class { observe() {} disconnect() {} };
});
beforeEach(() => { jest.clearAllMocks(); mockSearch = ''; axios.get.mockResolvedValue({ data: creators }); });

test('the discovery name and photo open a card without the media capture handler navigating away', async () => {
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host), onView = jest.fn();
  try {
    await act(async () => root.render(<ReelCard c={creators[0]} onView={onView} />));
    await act(async () => host.querySelector('.bui-reel-glass').click());
    expect(document.querySelector('[role="dialog"] [data-profile-id]').getAttribute('data-profile-id')).toBe('c1');
    expect(onView).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test('language filter selects several languages and visibly marks the active filter', async () => {
  axios.get.mockResolvedValue({ data: [
    { ...creators[0], languages: ['English'] },
    { ...creators[1], languages: ['Hindi'] },
    { id: 'c3', first_name: 'Zoya', languages: ['Tamil'] },
  ] });
  const { host, done } = await mount();
  const filter = [...host.querySelectorAll('.bui-fbtn')].find((b) => b.textContent.includes('Language'));
  await act(async () => filter.click());
  const pick = (text) => [...document.querySelectorAll('.bui-chip')].find((b) => b.textContent === text);
  await act(async () => pick('English').click());
  await act(async () => pick('Hindi').click());
  expect(pick('English').getAttribute('aria-pressed')).toBe('true');
  expect(pick('Hindi').getAttribute('aria-pressed')).toBe('true');
  expect(filter.classList.contains('is-on')).toBe(true);
  expect([...host.querySelectorAll('.bui-reel-name')].map((n) => n.textContent)).toEqual(['Devanshika', 'Asha']);
  await done();
});

test('creator card shows the whole name and the price per video, never a delivered count', async () => {
  const { host, done } = await mount();
  const names = [...host.querySelectorAll('.bui-reel-name')].map((n) => n.textContent);
  expect(names).toEqual(['Devanshika', 'Asha']);
  const prices = [...host.querySelectorAll('.bui-reel-price')].map((n) => n.textContent);
  expect(prices).toEqual(['From\u20b92,000 / video', 'FromOn request']);
  expect(host.textContent).not.toMatch(/delivered/i);
  await done();
});

test('verification remains available inside Creator details when delivery data is absent', async () => {
  const { host, done } = await mount();
  expect(host.querySelectorAll('.bui-reel-deliv')).toHaveLength(0);
  await act(async () => [...host.querySelectorAll('.bui-fbtn')].find((b) => b.textContent.includes('Creator details')).click());
  expect(host.querySelector('[role="dialog"]').textContent).toContain('ID verified');
  expect(host.textContent).not.toContain('Delivers in 3 days');
  await done();
});

test('delivery_days on the card shows "N-day delivery" and the Delivers in 3 days switch filters', async () => {
  axios.get.mockResolvedValue({ data: [{ ...creators[0], delivery_days: 2 }, { ...creators[1], delivery_days: 5 }] });
  const { host, done } = await mount();
  expect([...host.querySelectorAll('.bui-reel-deliv')].map((n) => n.textContent)).toEqual(['· 2-day delivery', '· 5-day delivery']);
  await act(async () => [...host.querySelectorAll('.bui-fbtn')].find((b) => b.textContent.includes('Creator details')).click());
  const sw = host.querySelector('.bui-filter-check input');
  await act(async () => sw.click());
  expect([...host.querySelectorAll('.bui-reel-name')].map((n) => n.textContent)).toEqual(['Devanshika']);
  await done();
});

test('Browse page links to the preferred collection with the agreed wording', async () => {
  const { host, done } = await mount();
  expect(host.querySelector('.bc-approved-link').textContent).toContain('Meet Our Preferred Creators');
  expect(host.textContent).not.toContain('Approved by Our UGCAD Team');
  await done();
});

test('preferred collection page heading, subtitle and only the flagged creators', async () => {
  mockSearch = 'collection=ugcad-approved';
  const { host, done } = await mount();
  expect(host.querySelector('h1').textContent).toBe('Preferred Creators by the UGCAD Team');
  expect(host.querySelectorAll('.bui-reel-name')).toHaveLength(1);
  expect(host.textContent).toContain('Devanshika');
  await done();
});

// Names collapsed to "D..." when category chips sat beside them: the name row holds only
// the name, the KYC tick and the level badge.
test('the name row carries no category chips', async () => {
  const { host, done } = await mount();
  expect(host.querySelectorAll('.bui-reel-who .cat-rail')).toHaveLength(0);
  expect(host.querySelectorAll('.bui-reel-top .bui-badge').length).toBeGreaterThan(0);
  await done();
});


test('genres have a separate dropdown from content style and preserve search', async () => {
  mockSearch = 'q=beauty&category=Fashion';
  const { host, done } = await mount();
  const tabs = [...host.querySelectorAll('.bui-fbtn')];
  expect(tabs.map((b) => b.textContent)).toEqual(['Content style', 'Genres', 'Creator details', 'Budget', 'Language']);
  expect(host.querySelector('.bsh-category-row')).toBeNull();
  expect(host.querySelector('[role="switch"]')).toBeNull();
  expect(tabs[0].getAttribute('aria-pressed')).toBe('false');
  expect(tabs[1].getAttribute('aria-pressed')).toBe('true');
  await act(async () => tabs[0].click());
  expect(host.querySelector('[role="dialog"]').textContent).not.toContain('Genres & categories');
  await act(async () => [...host.querySelector('[role="dialog"]').querySelectorAll('button')].find((b) => b.textContent === 'Clear').click());
  expect(mockNavigate).not.toHaveBeenCalled();
  await act(async () => tabs[1].click());
  const dropdown = host.querySelector('[role="dialog"]');
  expect(dropdown.textContent).toContain('Genres & categories');
  const beauty = [...dropdown.querySelectorAll('button')].find((b) => b.textContent === 'Beauty');
  await act(async () => beauty.click());
  const params = new URLSearchParams(mockNavigate.mock.calls.at(-1)[0].search);
  expect(params.get('category')).toBe('Beauty');
  expect(params.get('q')).toBe('beauty');
  await act(async () => [...dropdown.querySelectorAll('button')].find((b) => b.textContent === 'Clear').click());
  const cleared = new URLSearchParams(mockNavigate.mock.calls.at(-1)[0].search);
  expect(cleared.has('category')).toBe(false);
  expect(cleared.get('q')).toBe('beauty');
  await done();
});

test('dropdown closes on Escape or outside click and preserves selected values', async () => {
  axios.get.mockResolvedValue({ data: [{ ...creators[0], languages: ['English'] }] });
  const { host, done } = await mount();
  const language = [...host.querySelectorAll('.bui-fbtn')].find((b) => b.textContent === 'Language');
  await act(async () => language.click());
  await act(async () => [...host.querySelectorAll('.bui-chip')].find((b) => b.textContent === 'English').click());
  await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
  expect(language.getAttribute('aria-expanded')).toBe('false');
  expect(language.getAttribute('aria-pressed')).toBe('true');
  expect(document.activeElement).toBe(language);
  await act(async () => language.click());
  expect([...host.querySelectorAll('.bui-chip')].find((b) => b.textContent === 'English').getAttribute('aria-pressed')).toBe('true');
  await act(async () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));
  expect(host.querySelector('[role="dialog"]')).toBeNull();
  await done();
});

test('outside profile preview uses the banner card and opens the brief or full profile', async () => {
  axios.get.mockImplementation(async (url) => ({ data: url.includes('/profile/') ? {
    ...creators[0], kyc_verified: true, public_creator_id: 'UGC-42',
    profile: { banner: '/banner.jpg', languages: ['English', 'Hindi'] },
  } : creators }));
  const { host, done } = await mount();
  await act(async () => host.querySelector('.bui-reel-media').click());
  const card = document.querySelector('.bcq-profile-preview .creator-profile-card');
  expect(card).not.toBeNull();
  expect(card.querySelector('.cpc-banner img').getAttribute('src')).toContain('/banner.jpg');
  expect(card.textContent).toContain('2 languages');
  expect(card.textContent).toContain('Verified');
  await act(async () => [...card.querySelectorAll('button')].find((b) => b.textContent === 'Send a brief').click());
  expect(mockNavigate).toHaveBeenCalledWith('/dashboard/business/creator/c1?brief=1');
  await act(async () => [...document.querySelectorAll('.bcq-actions button')].find((b) => b.textContent === 'View profile').click());
  expect(mockNavigate).toHaveBeenCalledWith('/dashboard/business/creator/c1');
  await done();
});

test('card meta line (rating / New on UGCad + delivery days) stays on one line', () => {
  const css = fs.readFileSync(path.join(__dirname, '../styles/brand-ui.css'), 'utf8');
  const rule = css.match(/\.bui-reel-meta\{[^}]*\}/)[0];
  expect(rule).toContain('flex-wrap:nowrap');
  expect(rule).toContain('white-space:nowrap');
});
