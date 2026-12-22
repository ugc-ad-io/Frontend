import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import CreatorProfileModal from './CreatorProfileModal';
import { publishLiveUpdate } from '../lib/liveUpdates';

jest.mock('axios', () => ({ get: jest.fn(), put: jest.fn(), post: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator' } }) }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../utils/upload', () => ({ uploadMedia: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const stored = { id: 'creator', nickname: 'Creator', profile: { fullName: 'Old Name', address: 'Old Address', delivery_days: 7 }, portfolio: [] };
beforeEach(() => {
  window.matchMedia = jest.fn(() => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  Element.prototype.scrollIntoView = jest.fn();
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/profile/') ? JSON.parse(JSON.stringify(stored)) : [] }));
  axios.put.mockResolvedValue({ data: { message: 'Profile updated' } });
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); jest.clearAllMocks(); });
const button = text => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === text);
const field = text => [...host.querySelectorAll('label')].find(l => l.firstChild?.textContent.trim() === text)?.querySelector('input,textarea');
const type = async (label, value) => {
  const input = field(label);
  await act(async () => {
    const prototype = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

test('one save retains edits in multiple sections across a background profile refresh', async () => {
  await act(async () => root.render(<CreatorProfileModal id="creator" editable asPage />));
  expect(host.querySelector('.cpm-tabs').textContent).toContain('Reviews');
  await act(async () => button('Edit Profile').click());
  expect(host.querySelector('.cpm-tabs')).toBeNull();
  await type('Full Name', 'New Name');
  await act(async () => publishLiveUpdate());
  await type('Address', 'New Address');
  await act(async () => publishLiveUpdate());
  await act(async () => button('Save').click());
  expect(host.querySelector('.cpm-tabs').textContent).toContain('Reviews');
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/profile/creator'),
    expect.objectContaining({ fullName: 'New Name', address: 'New Address', delivery_days: 7 }));
});

test('Change banner opens the picker and shows each newly uploaded banner', async () => {
  await act(async () => root.render(<CreatorProfileModal id="creator" editable asPage />));
  const input = host.querySelector('.cpm-banner input[type="file"]');
  input.click = jest.fn();
  await act(async () => button('Change banner').click());
  expect(input.click).toHaveBeenCalledTimes(1);
  for (const url of ['https://media/banner_1.png', 'https://media/banner_2.png']) {
    axios.post.mockResolvedValueOnce({ data: { banner: url } });
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['x'], 'same.png', { type: 'image/png' })] });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    expect(axios.post).toHaveBeenLastCalledWith(expect.stringContaining('/profile/upload-banner'), expect.any(FormData), expect.any(Object));
    expect(host.querySelector('.cpm-banner').style.backgroundImage).toContain(url);
  }
});

test('banner input clicks do not bubble back into the picker opener', async () => {
  await act(async () => root.render(<CreatorProfileModal id="creator" editable asPage />));
  const input = host.querySelector('.cpm-banner input[type="file"]');
  const click = jest.spyOn(input, 'click');
  await act(async () => button('Change banner').click());
  expect(click).toHaveBeenCalledTimes(1);
  click.mockClear();
  await act(async () => host.querySelector('.cpm-banner').click());
  expect(click).toHaveBeenCalledTimes(1);
});

test('cancel discards draft edits when the editor is reopened', async () => {
  await act(async () => root.render(<CreatorProfileModal id="creator" editable asPage />));
  await act(async () => button('Edit Profile').click());
  await type('Full Name', 'Unsaved Name');
  await act(async () => button('Cancel').click());
  expect(host.querySelector('.cpm-tabs').textContent).toContain('Reviews');
  await act(async () => button('Edit Profile').click());
  expect(host.querySelector('.cpm-tabs')).toBeNull();
  expect(field('Full Name').value).toBe('Old Name');
  expect(axios.put).not.toHaveBeenCalled();
});

test('signup delivery prefills the editor, then the edited value survives refresh and reopening', async () => {
  const clip = { videoUrl: 'https://media/video.mp4', delivery: '4' };
  let saved = { ...stored, portfolio: [clip], profile: { fullName: 'Creator', portfolio_items: [clip] } };
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/profile/') ? saved : [] }));
  axios.put.mockImplementation((url, payload) => {
    saved = { ...saved, profile: { ...saved.profile, ...payload } };
    return Promise.resolve({ data: { message: 'Profile updated' } });
  });
  await act(async () => root.render(<CreatorProfileModal id="creator" editable asPage />));
  await act(async () => button('Edit Profile').click());
  expect(field('Typical Delivery (days) *').value).toBe('4');
  await type('Typical Delivery (days) *', '6');
  await act(async () => button('Save').click());
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/profile/creator'), expect.objectContaining({
    delivery_days: 6, rate_card: expect.objectContaining({ delivery_days: 6 }),
  }));
  await act(async () => publishLiveUpdate());
  const summary = [...host.querySelectorAll('.cpm-hl')].find(row => row.querySelector('label')?.textContent === 'Delivery');
  expect(summary.textContent).toContain('6 days');
  await act(async () => button('Edit Profile').click());
  expect(field('Typical Delivery (days) *').value).toBe('6');
});

test('districts are selectable and saved, and changing state clears the previous district', async () => {
  await act(async () => root.render(<CreatorProfileModal id="creator" editable asPage />));
  await act(async () => button('Edit Profile').click());
  const select = label => [...host.querySelectorAll('label')].find(l => l.firstChild?.textContent.trim() === label).querySelector('select');
  const choose = async (label, value) => act(async () => {
    const input = select(label);
    input.value = value; input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await choose('State', 'Madhya Pradesh');
  const names = [...select('City / district').options].map(o => o.value);
  expect(names).toEqual(expect.arrayContaining(['Mauganj', 'Maihar', 'Pandhurna', 'Niwari']));
  await choose('City / district', 'Mauganj');
  await choose('State', 'Kerala');
  expect(select('City / district').value).toBe('');
  expect([...select('City / district').options].map(o => o.value)).not.toContain('Mauganj');
  await choose('State', 'Madhya Pradesh');
  await choose('City / district', 'Mauganj');
  await act(async () => button('Save').click());
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/profile/creator'),
    expect.objectContaining({ state: 'Madhya Pradesh', city: 'Mauganj' }));
});
