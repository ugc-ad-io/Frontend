import { creatorDeliveryDays } from './creatorDelivery';

test('restores the slowest signup delivery when a typical delivery was never saved', () => {
  expect(creatorDeliveryDays({ profile: { portfolio_items: [{ delivery: '2' }, { delivery: '4 days' }] } })).toBe(4);
});

test.each([
  { delivery_days: 6 }, { rate_card: { delivery_days: '6' } }, { deliveryDays: '6' },
])('a saved profile value overrides signup values and stale directory aliases: %j', explicit => {
  expect(creatorDeliveryDays({ delivery_days: 2, profile: { ...explicit, portfolio_items: [{ delivery: 4 }] } })).toBe(6);
});

test.each([0, -1, '', 'unknown', false, Infinity, 2.5])('does not invent delivery from %s', delivery => {
  expect(creatorDeliveryDays({ profile: { delivery_days: delivery } })).toBeNull();
});
