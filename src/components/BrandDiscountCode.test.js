import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import BrandDiscountCode from './BrandDiscountCode';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
beforeEach(() => {
  jest.clearAllMocks(); axios.get.mockResolvedValue({ data: { active: false } });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const mount = () => act(async () => root.render(<BrandDiscountCode />));
const type = value => act(async () => {
  const input = host.querySelector('input');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
const submit = () => act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
test('applies a code and shows the active platform fee offer', async () => {
  axios.post.mockResolvedValue({ data: { active: true, discount_percent: 21, discount_code: 'UGCD1234' } });
  await mount(); expect(host.querySelector('button').disabled).toBe(true);
  await type(' ugcd1234 '); await submit();
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/sales/brand-discount'), { code: 'UGCD1234' });
  expect(host.querySelector('[role=status]').textContent).toContain('21% off the UGCAD platform fee');
  expect(host.querySelector('input').value).toBe('');
});
test('an invalid code stays editable and does not show success', async () => {
  axios.post.mockRejectedValue({ response: { data: { detail: 'Invalid or unapproved discount code' } } });
  await mount(); await type('WRONG'); await submit();
  expect(host.querySelector('[role=alert]').textContent).toContain('Invalid or unapproved');
  expect(host.querySelector('[role=status]')).toBeNull();
  expect(host.querySelector('input').value).toBe('WRONG');
});
test('loads an existing active offer', async () => {
  axios.get.mockResolvedValue({ data: { active: true, discount_percent: 10, discount_code: 'UGCDOLD' } });
  await mount(); expect(host.textContent).toContain('10% off'); expect(host.textContent).toContain('UGCDOLD');
});
