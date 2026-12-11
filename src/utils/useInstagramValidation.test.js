import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import useInstagramValidation from './useInstagramValidation';

jest.mock('axios', () => ({ post: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function Form({ value }) {
  const { check, status } = useInstagramValidation(value, '/api');
  const [allowed, setAllowed] = useState(null);
  return <div data-allowed={String(allowed)}>
    <button onClick={() => { check().then(setAllowed); }}>Check</button>
    <output data-status={status?.status}>{status?.msg}</output>
  </div>;
}

test.each(['https://www.instagram.com/golden.filter/', '@golden.filter'])(
  'accepts %s when Instagram cannot confirm the account, without claiming it is verified', async value => {
    axios.post.mockReset();
    axios.post.mockResolvedValue({ data: { uncertain: true, reason: 'unverified' } });
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
    try {
      await act(async () => root.render(<Form value={value} />));
      await act(async () => host.querySelector('button').click());
      expect(host.firstChild.dataset.allowed).toBe('true');
      expect(host.querySelector('output').dataset.status).toBe('valid');
      expect(host.querySelector('output').textContent).toBe('Instagram profile link format is valid.');
      expect(host.textContent).not.toContain('account found');
      expect(host.textContent).not.toContain("couldn't confirm");
      expect(axios.post).toHaveBeenCalledWith('/api/validate/instagram', { username: 'golden.filter' });
      await act(async () => host.querySelector('button').click());
      expect(axios.post).toHaveBeenCalledTimes(1); // blur and submit reuse the same check
    } finally { await act(async () => root.unmount()); host.remove(); }
  }
);

test.each([
  [{ data: { valid: true } }, null, 'valid', 'true'],
  [{ data: { valid: false, reason: 'not_found' } }, null, 'invalid', 'false'],
  [null, new Error('timeout'), 'valid', 'true'],
  [null, { response: { status: 503 } }, 'valid', 'true'],
  [null, { response: { status: 401 } }, 'invalid', 'false'],
  [null, { response: { status: 403 } }, 'invalid', 'false'],
])('distinguishes confirmed, missing and temporarily unavailable accounts', async (response, error, status, allowed) => {
  axios.post.mockReset();
  if (error) axios.post.mockRejectedValue(error); else axios.post.mockResolvedValue(response);
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<Form value="@golden.filter" />));
    await act(async () => host.querySelector('button').click());
    expect(host.firstChild.dataset.allowed).toBe(allowed);
    expect(host.querySelector('output').dataset.status).toBe(status);
    if (error && allowed === 'true') expect(host.querySelector('output').textContent).toBe('Instagram profile link format is valid.');
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test('rejects malformed links locally and does not reuse a check after the value changes', async () => {
  axios.post.mockReset();
  axios.post.mockResolvedValue({ data: { valid: true } });
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<Form value="@golden.filter" />));
    await act(async () => host.querySelector('button').click());
    await act(async () => root.render(<Form value="https://instagram.com/p/a-post" />));
    await act(async () => host.querySelector('button').click());
    expect(host.firstChild.dataset.allowed).toBe('false');
    expect(host.querySelector('output').dataset.status).toBe('invalid');
    expect(axios.post).toHaveBeenCalledTimes(1);
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test('shows checking while the account request is pending and clears confirmation when edited', async () => {
  axios.post.mockReset();
  let finish;
  axios.post.mockReturnValue(new Promise(resolve => { finish = resolve; }));
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  try {
    await act(async () => root.render(<Form value="@golden.filter" />));
    await act(async () => host.querySelector('button').click());
    expect(host.querySelector('output').dataset.status).toBe('checking');
    expect(host.querySelector('output').textContent).toContain('Checking Instagram');
    await act(async () => finish({ data: { valid: true } }));
    expect(host.querySelector('output').textContent).toBe('Instagram account found.');
    await act(async () => root.render(<Form value="@different.profile" />));
    expect(host.querySelector('output').textContent).toBe('');
  } finally { await act(async () => root.unmount()); host.remove(); }
});
