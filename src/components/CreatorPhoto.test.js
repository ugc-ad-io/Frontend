import { act } from 'react';
import { createRoot } from 'react-dom/client';
import CreatorPhoto from './CreatorPhoto';
import { creatorPhotoSources } from '../utils/creatorPhoto';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => localStorage.clear());

test('bid, nested profile and conversation photos resolve with upload authentication', () => {
  localStorage.setItem('token', 'photo-test');
  for (const creator of [
    { creator_photo: '/uploads/anuj.jpg' },
    { profile: { profile_picture: '/uploads/anuj.jpg' } },
    { profile_picture: '/uploads/anuj.jpg' },
    { avatar_url: '/uploads/anuj.jpg' },
    { creator_photos: ['/uploads/anuj.jpg'] },
  ]) {
    const url = new URL(creatorPhotoSources(creator)[0]);
    expect(url.pathname).toBe('/uploads/anuj.jpg');
    expect(url.searchParams.get('token')).toBe('photo-test');
  }
  expect(creatorPhotoSources({ profile_photo: {}, avatar: 42, profile_photos: null })).toEqual([]);
});

test('tries alternate photos before the initial and recovers after a photo update', async () => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<CreatorPhoto name="@Anuj" creator={{ creator_photo: '/uploads/broken.jpg', creator_photos: ['/uploads/broken.jpg', '/uploads/current.jpg'] }} />));
    expect(host.querySelector('img').src).toContain('/uploads/broken.jpg');
    await act(async () => host.querySelector('img').dispatchEvent(new Event('error')));
    expect(host.querySelector('img').src).toContain('/uploads/current.jpg');
    await act(async () => host.querySelector('img').dispatchEvent(new Event('error')));
    expect(host.querySelector('img')).toBeNull();
    expect(host.textContent).toBe('A');
    await act(async () => root.render(<CreatorPhoto name="Anuj" creator={{ profile_photo: '/uploads/new.jpg' }} />));
    expect(host.querySelector('img').src).toContain('/uploads/new.jpg');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
