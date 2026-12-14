import { useEffect, useState } from 'react';

/**
 * A person's photo that falls back to `initial` (their name's first letter, or whatever the
 * surrounding avatar already shows when there is no photo) when the file can't be loaded —
 * a dead link, a 401/404. A photo that loads is left exactly as it was.
 *
 * Render it inside the avatar circle: it returns either the <img> or the plain text.
 */
export default function PhotoOrInitial({ src, fallbackSrcs = [], initial = null, alt = '' }) {
  const [failedIndex, setFailedIndex] = useState(0);
  const sources = [...new Set([src, ...fallbackSrcs].filter(Boolean))];
  const sourceKey = sources.join('|');
  // A different photo (e.g. the creator re-uploaded) gets a fresh chance to load.
  useEffect(() => { setFailedIndex(0); }, [sourceKey]);
  if (!sources[failedIndex]) return initial;
  return <img src={sources[failedIndex]} alt={alt} onError={() => setFailedIndex(index => index + 1)} />;
}
