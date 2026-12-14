const positiveDays = value => {
  if (!['string', 'number'].includes(typeof value)) return null;
  const days = Number(String(value).trim().replace(/\s*days?$/i, ''));
  return Number.isSafeInteger(days) && days > 0 ? days : null;
};

// A saved profile edit wins over signup's per-video delivery values. Older
// signups only stored those values, so use their slowest promised delivery.
export function creatorDeliveryDays(creator = {}) {
  const profile = creator?.profile || {};
  for (const value of [profile.delivery_days, profile.rate_card?.delivery_days,
    profile.deliveryDays, creator?.delivery_days, creator?.turnaround_days]) {
    const days = positiveDays(value);
    if (days) return days;
  }
  const clips = [profile.portfolio_items, creator?.portfolio, profile.portfolio]
    .flatMap(items => Array.isArray(items) ? items : []);
  const days = clips.map(clip => positiveDays(clip?.delivery ?? clip?.delivery_days)).filter(Boolean);
  return days.length ? Math.max(...days) : null;
}
