import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import BidVideoPreview from './BidVideoPreview';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('left thumbnail and opened player use the same video instead of a profile-photo poster', async () => {
  localStorage.setItem('token', 'test-token');
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<BidVideoPreview video="/uploads/selected.mp4" photo="/uploads/profile.jpg" name="Meet" className="bui-bid-poster" />));
    const preview = host.querySelector('video');
    expect(preview.src).toContain('/uploads/selected.mp4?token=test-token#t=0.1');
    expect(preview.hasAttribute('poster')).toBe(false);
    expect(host.querySelectorAll('video')).toHaveLength(1);
    expect(host.querySelector('img')).toBeNull();
    await act(async () => host.querySelector('button').click());
    const player = document.querySelector('[role="dialog"] video');
    expect(player.src).toBe(preview.src.split('#')[0]);
    expect(player.controls).toBe(true);
    await act(async () => document.querySelector('.pm-close').click());
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('token');
  }
});
