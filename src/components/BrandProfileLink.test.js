import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import BrandProfileLink, { brandIdOf } from './BrandProfileLink';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
jest.mock('./SafetyMenu', () => () => null);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('brand name and logo open the public profile above a clickable brief and Escape restores focus', async () => {
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/reviews/') ? [] : { business_name: 'Glow Labs', banner: '/uploads/banners/glow.png', profile: { social_links: { instagram: 'https://instagram.com/glowlabs', linkedin: '' } } } }));
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host), openBrief = jest.fn(), parentKey = jest.fn();
  try {
    await act(async () => root.render(<article onClick={openBrief} onKeyDown={parentKey}>
      <BrandProfileLink brandId="brand-1" name="Glow Labs">Glow Labs</BrandProfileLink>
      <BrandProfileLink brandId="brand-1" name="Glow Labs" avatar><img src="/logo.png" alt="Glow Labs" /></BrandProfileLink>
      <BrandProfileLink>Unknown brand</BrandProfileLink>
    </article>));
    const triggers = host.querySelectorAll('button');
    expect(triggers).toHaveLength(2);
    for (const trigger of triggers) {
      trigger.focus();
      await act(async () => trigger.click());
      const dialog = document.querySelector('[role=dialog]');
      expect(dialog.textContent).toContain('Glow Labs');
      expect(dialog.querySelector('.bpc-banner').style.backgroundImage).toContain('/uploads/banners/glow.png');
      expect([...dialog.querySelectorAll('.bpc-hl-socials a')].map(a => a.href)).toEqual(['https://instagram.com/glowlabs']);
      expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/profile/brand-1'));
      expect(openBrief).not.toHaveBeenCalled();
      await act(async () => dialog.querySelector('button').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
      expect(parentKey).not.toHaveBeenCalled();
      await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
      expect(document.querySelector('[role=dialog]')).toBeNull();
      expect(document.activeElement).toBe(trigger);
    }
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test('brand IDs resolve from campaign and deal responses', () => {
  expect(brandIdOf({ business_id: 'b1' })).toBe('b1');
  expect(brandIdOf({ brand: { id: 'b2' }, campaign: { business_id: 'b1' } })).toBe('b2');
  expect(brandIdOf({ campaign: { business_id: 'b3' } })).toBe('b3');
  expect(brandIdOf({})).toBeUndefined();
});
