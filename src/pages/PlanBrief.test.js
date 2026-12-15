import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import PlanBrief from './PlanBrief';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('../components/BriefOverlay', () => ({ children }) => <div>{children}</div>);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('custom settings persist per video, require a description, and reach the submitted brief', async () => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/profile/')
    ? { profile: { rate_card: { expected_payout: 1000 } } }
    : url.includes('/wallet') ? { available_balance: 100000 } : {} }));
  axios.post.mockResolvedValue({ data: {} });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const field = (name, selector) => [...host.querySelectorAll('label')].find(el => el.querySelector('.bui-pv-field-lbl')?.textContent.startsWith(name)).querySelector(selector);
  const change = async (el, value) => act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  });
  try {
    await act(async () => root.render(<PlanBrief creatorId="creator" onClose={() => {}} />));
    await change(field('Product / brand name', 'input'), 'Café launch');
    await change(field('What are you promoting?', 'textarea'), 'Our new coffee shop and bakery');
    await change(field('Hook / main idea', 'input'), 'Coffee time');
    await change(field('Key message', 'input'), 'Freshly roasted');
    await change(field('Background', 'select'), 'Custom');
    expect(host.querySelector('.bui-pv-send').disabled).toBe(true);
    await change(field('Custom background', 'input'), '   ');
    expect(host.querySelector('.bui-pv-send').disabled).toBe(true);
    await change(field('Custom background', 'input'), '  Inside our café  ');
    await act(async () => host.querySelector('[aria-label="More videos"]').click());
    await act(async () => [...host.querySelectorAll('.bui-pv-vtab')].find(el => el.textContent === 'Video 2').click());
    expect(field('Background', 'select').value).toBe('Green Screen');
    await change(field('Background', 'select'), 'Custom');
    expect(field('Custom background', 'input').value).toBe('');
    expect(host.querySelector('.bui-pv-send').disabled).toBe(true);
    await change(field('Custom background', 'input'), 'At our shop entrance');
    await act(async () => [...host.querySelectorAll('.bui-pv-vtab')].find(el => el.textContent === 'Video 1').click());
    expect(field('Custom background', 'input').value).toBe('  Inside our café  ');
    expect(host.querySelector('.bui-pv-send').disabled).toBe(false);
    await act(async () => host.querySelector('.bui-pv-send').click());
    const payload = axios.post.mock.calls.find(([url]) => url.endsWith('/campaigns'))[1];
    expect(payload.brief_text).toContain('Background: Inside our café');
    expect(payload.brief_text).toContain('Background: At our shop entrance');
    expect(payload.brief_text).not.toContain('Background: Custom');
  } finally { await act(async () => root.unmount()); host.remove(); }
});
