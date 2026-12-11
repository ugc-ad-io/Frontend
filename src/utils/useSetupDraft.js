import { useCallback, useState } from 'react';

const prefix = (userId, form) => `ugcad:setup:v1:${encodeURIComponent(userId)}:${form}:`;
const keyFor = (userId, form, field) => userId ? prefix(userId, form) + field : null;

export function hasSetupDraft(userId, form, field) {
  try { return Boolean(userId && sessionStorage.getItem(keyFor(userId, form, field))); }
  catch { return false; }
}

export function clearSetupDraft(userId, form) {
  if (!userId) return;
  try {
    Object.keys(sessionStorage).filter(key => key.startsWith(prefix(userId, form)))
      .forEach(key => sessionStorage.removeItem(key));
  } catch { /* Storage can be disabled by the browser. */ }
}

export default function useSetupDraft(userId, form, field, initial) {
  const key = keyFor(userId, form, field);
  const [state, setState] = useState(() => {
    try {
      const stored = key && sessionStorage.getItem(key);
      if (stored) {
        // Object URLs belong to the previous document; uploaded media URLs survive.
        const restored = JSON.parse(stored, (_, value) =>
          typeof value === 'string' && value.startsWith('blob:') ? '' : value);
        if (restored && typeof restored === 'object' && !Array.isArray(restored)) {
          return { ...initial, ...restored,
            ...(field === 'data' ? { videoPreview: restored.videoUrl || restored.videoPreview || '' } : {}) };
        }
        if (restored !== null && typeof restored === typeof initial && Array.isArray(restored) === Array.isArray(initial)) return restored;
      }
    } catch { /* An invalid or unavailable draft must not break the form. */ }
    return initial;
  });
  const update = useCallback(value => {
    setState(previous => {
      const next = typeof value === 'function' ? value(previous) : value;
      // Write during the update so navigating away immediately retains the edit.
      try { if (key) sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* Keep editing in memory. */ }
      return next;
    });
  }, [key]);
  return [state, update];
}
