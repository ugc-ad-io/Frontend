export const MAX_DELIVERY_DAYS = 7;
export const DELIVERY_OPTIONS = Array.from({ length: MAX_DELIVERY_DAYS }, (_, i) => i + 1);
export const MAX_PITCH_WORDS = 150;

export const wordCount = (text) => (String(text || '').match(/\S+/g) || []).length;

// Keeps the first `max` words (typing or pasting past the limit is cut off).
export const clipWords = (text, max = MAX_PITCH_WORDS) => {
  let n = 0;
  const out = String(text || '').replace(/\S+/g, (w) => (++n > max ? '' : w));
  return n > max ? out.trimEnd() : out;
};

export const bidDetailsError = (days, proposal) => {
  if (!/^\d+$/.test(String(days)) || Number(days) < 1 || Number(days) > MAX_DELIVERY_DAYS)
    return `Estimated delivery must be a whole number from 1 to ${MAX_DELIVERY_DAYS} days.`;
  if (!String(proposal || '').trim()) return 'Describe why you are a good fit for this brief.';
  if (wordCount(proposal) > MAX_PITCH_WORDS) return `Your application must be ${MAX_PITCH_WORDS} words or fewer.`;
  if (String(proposal).length > 1000) return 'Your application must be 1,000 characters or fewer.';
  return '';
};
