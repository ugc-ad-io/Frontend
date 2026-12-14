import { MAX_PITCH_WORDS, wordCount } from '../utils/bidValidation';

const line = { display: 'block', margin: '6px 2px 0', fontSize: 12.5, fontWeight: 600, lineHeight: 1.45 };

// Nudge under the delivery dropdown: 1–5 days = good, 6–7 = slower.
export function DeliveryHint({ days }) {
  const d = Number(days);
  if (!d) return null;
  return d <= 5
    ? <span role="status" style={{ ...line, color: '#0f7a3d' }}>⚡ The faster the delivery, the better your chance to get hired.</span>
    : <span role="status" style={{ ...line, color: '#b45309' }}>Longer delivery times lower your chance to get hired.</span>;
}

export function WordCount({ text }) {
  const n = wordCount(text);
  return (
    <span style={{ ...line, fontWeight: 500, textAlign: 'right', color: n >= MAX_PITCH_WORDS ? '#b45309' : '#6e6e96' }}>
      {n}/{MAX_PITCH_WORDS} words
    </span>
  );
}
