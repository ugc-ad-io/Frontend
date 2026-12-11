import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import CreatorChatBadges from './CreatorChatBadges';

jest.mock('axios', () => ({ get: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('loads verification and creator tier when the conversation only supplies an id', async () => {
  axios.get.mockResolvedValue({ data: { kyc_verified: true, level: 4 } });
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<CreatorChatBadges creator={{ nickname: 'Deshna' }} userId="creator-1" />));
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/profile/creator-1'));
    expect(host.querySelector('[aria-label="Identity verified"]')).not.toBeNull();
    expect(host.textContent).toContain('Level 2');
    axios.get.mockImplementation(() => new Promise(() => {}));
    await act(async () => root.render(<CreatorChatBadges creator={{}} userId="creator-2" />));
    expect(host.textContent).toBe('Creator');
    expect(host.querySelector('[aria-label="Identity verified"]')).toBeNull();
  } finally { await act(async () => root.unmount()); }
});

test('an unverified creator gets a creator tag without an identity verification badge', async () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<CreatorChatBadges creator={{}} />));
    expect(host.textContent).toBe('Creator');
    expect(host.querySelector('[aria-label="Identity verified"]')).toBeNull();
    await act(async () => root.render(<CreatorChatBadges creator={{ profile: { ugcad_approved: true, kyc_verified: true } }} />));
    expect(host.textContent).toContain('UGCAD.IO Choice');
    expect(host.querySelector('[aria-label="Identity verified"]')).not.toBeNull();
  } finally { await act(async () => root.unmount()); }
});
