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

let host, root;
beforeEach(() => {
  axios.post.mockReset();
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

test.each(['https://www.instagram.com/golden.filter/?igsh=abc', '@golden.filter', 'golden.filter'])(
  'accepts the valid format %s at blur and submit without an account lookup', async value => {
    await act(async () => root.render(<Form value={value} />));
    for (let i = 0; i < 2; i++) {
      await act(async () => host.querySelector('button').click());
      expect(host.firstChild.dataset.allowed).toBe('true');
      expect(host.querySelector('output').dataset.status).toBe('valid');
      expect(host.querySelector('output').textContent).toBe('Instagram profile link format is valid.');
    }
    expect(axios.post).not.toHaveBeenCalled();
    expect(host.textContent).not.toContain('account found');
  }
);

test.each(['@@person', 'https://instagram.com/p/a-post', 'https://evil.com/person', '@bad..name'])(
  'rejects malformed profile %s', async value => {
    await act(async () => root.render(<Form value={value} />));
    await act(async () => host.querySelector('button').click());
    expect(host.firstChild.dataset.allowed).toBe('false');
    expect(host.querySelector('output').dataset.status).toBe('invalid');
    expect(axios.post).not.toHaveBeenCalled();
  }
);

test('clears the previous result when edited and validates the new value', async () => {
  await act(async () => root.render(<Form value="@valid.name" />));
  await act(async () => host.querySelector('button').click());
  await act(async () => root.render(<Form value="@@invalid" />));
  expect(host.querySelector('output').textContent).toBe('');
  await act(async () => host.querySelector('button').click());
  expect(host.firstChild.dataset.allowed).toBe('false');
});
