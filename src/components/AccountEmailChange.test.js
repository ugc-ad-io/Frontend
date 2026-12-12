import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AccountEmailChange from './AccountEmailChange';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
const mockSetUser = jest.fn();
jest.mock('../App', () => ({ useAuth: () => ({ user: { email: 'old@example.com' }, setUser: mockSetUser }) }));
global.IS_REACT_ACT_ENVIRONMENT = true;

test('keeps the existing login until the new email is verified', async () => {
  localStorage.clear();
  axios.post.mockResolvedValueOnce({ data: { message: 'sent' } }).mockResolvedValueOnce({ data: { email: 'new@brand.com', token: 'new-session' } });
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const click = text => act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === text).click());
  const input = (id, value) => act(async () => {
    const el = host.querySelector(id);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  try {
    await act(async () => root.render(<AccountEmailChange />));
    await click('Change email');
    await input('#account-new-email', 'new@brand.com');
    await click('Send verification code');
    expect(mockSetUser).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBeNull();
    expect(host.querySelector('#account-new-email').disabled).toBe(true);
    await input('#account-email-code', '123456');
    await click('Verify and update email');
    expect(axios.post.mock.calls[1][1]).toEqual({ email: 'new@brand.com', code: '123456' });
    expect(localStorage.getItem('token')).toBe('new-session');
    expect(mockSetUser.mock.calls[0][0]({ email: 'old@example.com', approval_status: 'more_info' })).toEqual({ email: 'new@brand.com', approval_status: 'more_info' });
  } finally { await act(async () => root.unmount()); host.remove(); }
});
