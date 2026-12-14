import { mediaUrl } from './mediaUrl';

// Campaign bids, directory cards, public profiles and conversations use different
// field names for the same photo. Keep their URL and fallback handling together.
export function creatorPhotoSources(creator) {
  const c = creator || {};
  const p = c.profile || {};
  return [...new Set([
    c.creator_photo, c.profile_photo, c.profile_picture,
    p.profile_photo, p.profile_picture, c.creator_profile_photo,
    c.photo, c.avatar_url, c.avatar, p.avatar_url, p.avatar,
    ...(Array.isArray(c.creator_photos) ? c.creator_photos : []),
    ...(Array.isArray(c.profile_photos) ? c.profile_photos : []),
  ].filter(value => typeof value === 'string' && value.trim()).map(mediaUrl))];
}

export const creatorPhoto = creator => creatorPhotoSources(creator)[0] || '';
