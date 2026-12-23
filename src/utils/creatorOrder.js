// Brand-side creator lists: up to 4 UGCad preferred creators first, everyone else in a random order.
// The order comes from hashing seed + creator id, so it is stable while the page is open (filters,
// live refetches) and different on every visit. It no longer follows signup order.
export const PREFERRED_SLOTS = 4;

const rank = (id, seed) => {
  let h = (2166136261 ^ seed) >>> 0;
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return Math.imul(h, 2246822519) >>> 0;
};

export function orderCreators(list, seed) {
  const shuffled = [...list].sort((a, b) => rank(a.id, seed) - rank(b.id, seed));
  const top = shuffled.filter((c) => c.ugcad_approved).slice(0, PREFERRED_SLOTS);
  return [...top, ...shuffled.filter((c) => !top.includes(c))];
}
