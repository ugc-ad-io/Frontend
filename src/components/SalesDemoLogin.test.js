import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import SalesDemoLogin from './SalesDemoLogin';

jest.mock('axios', () => ({ get: jest.fn(), put: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const credentials = { email: 'demo@example.com', password: 'shared-password' };
const click = el => act(async () => el.click());
const button = label => [...host.querySelectorAll('button')].find(el => el.textContent.trim() === label);
const mount = canEdit => act(async () => root.render(<SalesDemoLogin canEdit={canEdit} />));
beforeEach(() => {
  jest.clearAllMocks();
  axios.get.mockResolvedValue({ data: credentials });
  axios.put.mockResolvedValue({ data: { success: true } });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: jest.fn().mockResolvedValue() } });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

test('team can reveal and copy the shared credentials without editing them', async () => {
  await mount(false);
  expect(host.querySelector('input[type="password"]').value).toBe(credentials.password);
  expect(button('Edit login')).toBeUndefined();
  await click(button('Show password'));
  expect(host.querySelectorAll('input')[1].type).toBe('text');
  await click(button('Copy email')); await click(button('Copy password'));
  expect(navigator.clipboard.writeText.mock.calls).toEqual([[credentials.email], [credentials.password]]);
  await click(button('Hide password'));
  expect(host.querySelectorAll('input')[1].type).toBe('password');
});

test('Super Admin can set the shared login on an unconfigured dashboard', async () => {
  axios.get.mockResolvedValue({ data: {} });
  await mount(true); await click(button('Set login'));
  for (const [type, value] of [['email', credentials.email], ['password', credentials.password]]) {
    const input = host.querySelector(`input[type="${type}"]`);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/sales/demo-login'), credentials);
  expect(host.querySelector('form')).toBeNull();
  expect(host.querySelector('input[type="password"]').value).toBe(credentials.password);
});

test('app WebViews can copy both credentials without the Clipboard API', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  const copied = [];
  document.execCommand = jest.fn(() => { copied.push(document.activeElement.value); return true; });
  try {
    await mount(false);
    await click(button('Copy email')); await click(button('Copy password'));
    expect(copied).toEqual([credentials.email, credentials.password]);
    expect(host.querySelector('input[type="password"]').value).toBe(credentials.password);
    expect(document.querySelector('textarea')).toBeNull();
  } finally { delete document.execCommand; }
});

test('failed requests offer a retry and never display credentials', async () => {
  axios.get.mockRejectedValueOnce(new Error('offline'));
  await mount(false);
  expect(host.querySelector('[role="alert"]')).not.toBeNull();
  expect(host.querySelector('input')).toBeNull();
  await click(button('Retry'));
  expect(host.querySelector('input').value).toBe(credentials.email);
});
