const RESERVED = new Set(['accounts', 'about', 'api', 'developer', 'direct', 'directory', 'emails', 'explore', 'legal', 'p', 'privacy', 'reel', 'reels', 'stories', 'tv', 'web']);

export function instagramHandle(value) {
  const raw = String(value || '').trim();
  const match = raw.match(/^(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-z0-9._]{1,30})\/?(?:[?#][^\s]*)?|@?([a-z0-9._]{1,30}))$/i);
  const handle = (match?.[1] || match?.[2] || '').toLowerCase();
  return handle && !handle.startsWith('.') && !handle.endsWith('.') && !handle.includes('..') && !RESERVED.has(handle) ? handle : '';
}

export const instagramError = (value) => String(value || '').trim() && !instagramHandle(value)
  ? 'Enter a valid Instagram profile URL or @username.' : '';
