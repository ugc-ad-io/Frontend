import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import BidVideoPreview from './BidVideoPreview';
import PhotoOrInitial from './PhotoOrInitial';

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

test('S3 thumbnail uses the small preview and falls back to the original when unavailable', async () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const original = 'https://ugcad-media.s3.ap-south-1.amazonaws.com/creators/demo.mp4';
  try {
    await act(async () => root.render(<BidVideoPreview video={original} name="Meet" />));
    expect(host.querySelector('video').src).toContain('/previews/creators/demo.mp4');
    expect(host.querySelector('img').src).toContain('/previews/creators/demo.jpg');
    await act(async () => host.querySelector('img').dispatchEvent(new Event('error')));
    expect(host.querySelector('img')).toBeNull();
    await act(async () => host.querySelector('video').dispatchEvent(new Event('error')));
    expect(host.querySelector('video').src).toBe(`${original}#t=0.1`);
  } finally { await act(async () => root.unmount()); }
});

test('a failed avatar tries another saved photo before showing the initial', async () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<PhotoOrInitial src="/missing.jpg" fallbackSrcs={['/working.jpg']} initial="M" />));
    await act(async () => host.querySelector('img').dispatchEvent(new Event('error')));
    expect(host.querySelector('img').getAttribute('src')).toBe('/working.jpg');
    await act(async () => host.querySelector('img').dispatchEvent(new Event('error')));
    expect(host.textContent).toBe('M');
  } finally { await act(async () => root.unmount()); }
});
