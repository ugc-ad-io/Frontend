import { act } from 'react';
import { createRoot } from 'react-dom/client';
import useSetupDraft, { clearSetupDraft } from './useSetupDraft';
import axios from 'axios';
import CreatorProfileSetup from '../pages/CreatorProfileSetup';
import BusinessProfileSetup from '../pages/BusinessProfileSetup';
import CreatorSetup from '../app/screens/creator/Setup';
import BrandSignup from '../app/screens/brand/Signup';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn() }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useLocation: () => ({ pathname: '/profile-setup' }), Link: ({ children }) => <span>{children}</span> }));
const mockUser = { id: 'draft-user', role: 'creator' };
jest.mock('../App', () => ({ useAuth: () => ({ user: mockUser, setUser: jest.fn(), logout: jest.fn() }) }));
jest.mock('../app/shell/AppShell', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/CreatorOnboardBar', () => () => null);
jest.mock('../components/BrandGateHeader', () => () => null);

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => {
  sessionStorage.clear();
  axios.get.mockResolvedValue({ data: {} });
  mockUser.profile = undefined;
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const mount = ui => act(async () => root.render(ui));
const remount = async ui => {
  await act(async () => root.unmount()); root = createRoot(host); await mount(ui);
};
const type = async (selector, value) => act(async () => {
  const input = host.querySelector(selector);
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});

test.each([
  ['creator website', CreatorProfileSetup, '#ps-name'],
  ['creator app', CreatorSetup, '#ps-name'],
  ['brand website', BusinessProfileSetup, '#bp-name'],
  ['brand app', BrandSignup, '#bp-name'],
])('%s restores an unfinished form when returning, ahead of the older saved profile', async (_, Screen, selector) => {
  await mount(<Screen />);
  await type(selector, 'Unsaved new name');
  mockUser.profile = { fullName: 'Old name', business_name: 'Old name' };
  axios.get.mockResolvedValue({ data: { profile: mockUser.profile } });
  await remount(<Screen />);
  expect(host.querySelector(selector).value).toBe('Unsaved new name');
});

test('a delayed brand profile response does not replace newly typed details', async () => {
  let resolve;
  axios.get.mockReturnValue(new Promise(done => { resolve = done; }));
  await mount(<BusinessProfileSetup />);
  await type('#bp-name', 'Typed while loading');
  await act(async () => resolve({ data: { profile: { business_name: 'Old saved name' } } }));
  expect(host.querySelector('#bp-name').value).toBe('Typed while loading');
});

test.each([
  ['website', CreatorProfileSetup, 'step'],
  ['app', CreatorSetup, 'appStep'],
])('%s: Next your rates opens rates without submitting, even when a saved rate is present', async (kind, Screen, stepKey) => {
  window.scrollTo = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  axios.put.mockReset(); axios.post.mockReset();
  axios.put.mockResolvedValue({ data: {} });
  sessionStorage.setItem(`ugcad:setup:v1:draft-user:creator:${stepKey}`, '1');
  sessionStorage.setItem('ugcad:setup:v1:draft-user:creator:data', JSON.stringify({
    name: 'Creator', profilePicture: 'https://media/photo.jpg', rawPayout: '1000',
    contentStyles: ['testimonial'], contentCategories: ['beauty'],
    portfolio: [{ id: 1, category: 'testimonial', price: '1000', delivery: '3', videoUrl: 'https://media/video.mp4' }],
    links: { instagram: '@creator', youtube: '', linkedin: '', tiktok: '' },
  }));
  await mount(<Screen />);
  const next = [...host.querySelectorAll('button')].find(b => b.textContent.includes('Next: your rates'));
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  await act(async () => next.dispatchEvent(click));
  if (kind === 'website') expect(click.defaultPrevented).toBe(true);
  expect(host.querySelector('#raw-payout').value).toBe('1000');
  expect(axios.put).not.toHaveBeenCalled();
  const submit = [...host.querySelectorAll('button')].find(b => b.textContent.includes('Submit profile'));
  expect(submit).toBeDefined();
  expect(submit).not.toBe(next);
  expect(next.isConnected).toBe(false);
  await act(async () => submit.click());
  expect(axios.put).toHaveBeenCalledTimes(1);
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/profile/creator'), expect.objectContaining({
    delivery_days: 3,
    rate_card: expect.objectContaining({ raw_payout: '1000', delivery_days: 3 }),
  }));
});

function Draft({ user = 'one', form = 'creator' }) {
  const [data, setData] = useSetupDraft(user, form, 'data', { name: '', videoUrl: '', videoPreview: '' });
  const [step, setStep] = useSetupDraft(user, form, 'step', 0);
  return <><output>{JSON.stringify({ data, step })}</output>
    <button onClick={() => { setData({ name: 'Meet', videoUrl: 'https://media/video.mp4', videoPreview: 'blob:old-document' }); setStep(2); }}>Edit</button></>;
}

test('restores the step and uploaded video, isolates users and clears after successful save', async () => {
  await mount(<Draft />);
  await act(async () => host.querySelector('button').click());
  await remount(<Draft />);
  expect(JSON.parse(host.querySelector('output').textContent)).toEqual({
    data: { name: 'Meet', videoUrl: 'https://media/video.mp4', videoPreview: 'https://media/video.mp4' }, step: 2,
  });
  await remount(<Draft user="two" />);
  expect(JSON.parse(host.querySelector('output').textContent).data.name).toBe('');
  await remount(<Draft form="brand" />);
  expect(JSON.parse(host.querySelector('output').textContent).data.name).toBe('');
  clearSetupDraft('one', 'creator');
  await remount(<Draft />);
  expect(JSON.parse(host.querySelector('output').textContent).step).toBe(0);
});

test.each(['{broken', 'null'])('malformed stored data %s does not break the form', async value => {
  sessionStorage.setItem('ugcad:setup:v1:one:creator:data', value);
  await mount(<Draft />);
  expect(JSON.parse(host.querySelector('output').textContent).data.name).toBe('');
});

test.each([[BrandSignup, true], [BrandSignup, false], [BusinessProfileSetup, true], [BusinessProfileSetup, false]])('brand submission saves contact and clears the draft only when successful (%s, %s)', async (Form, success) => {
  axios.put.mockReset();
  if (success) axios.put.mockResolvedValue({ data: { approval_status: 'pending' } });
  else axios.put.mockRejectedValue(new Error('offline'));
  await mount(<Form />);
  await type('#bp-name', 'Glow Labs');
  await type('#bp-contact', ' Priya Shah ');
  await type('#bp-web', 'glowlabs.in');
  await type('#bp-phone', '9876543210');
  await act(async () => {
    const select = host.querySelector('#bp-country');
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(select, 'India');
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(sessionStorage.getItem('ugcad:setup:v1:draft-user:brand:form')).not.toBeNull();
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.put).toHaveBeenCalledTimes(1);
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/profile/business'), expect.objectContaining({ contact_person: 'Priya Shah' }));
  expect(sessionStorage.getItem('ugcad:setup:v1:draft-user:brand:form') === null).toBe(success);
});
