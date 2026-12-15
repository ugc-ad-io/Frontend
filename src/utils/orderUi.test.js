import { isOfferPending, orderStatus } from './orderUi';
import { roomProgress, getPrimaryActionConfig } from '../app/screens/creator/orderLogic';

test('legacy counter booking cannot show filming or unlock delivery', () => {
  const deal = { current_state: 'Received - Content in Progress', can_submit_content: true,
    campaign: { booking_status: 'price_revision' } };
  expect(orderStatus(deal).label).toBe('Counteroffer pending');
  expect(roomProgress(deal, false).fill[1]).toBe(0);
  expect(getPrimaryActionConfig(deal, {}, false).type).toBe('passive');
});

test.each(['Awaiting Brand Response', 'Received - Content in Progress'])(
  'pending counter takes precedence over %s', (current_state) => {
    const deal = { current_state, can_submit_content: true,
      private_offer: { pending: true, is_counter: true, party: 'brand' } };
    expect(orderStatus(deal)).toEqual({ label: 'Counteroffer pending', tone: 'warn' });
    const progress = roomProgress(deal, false);
    expect(progress.labels[progress.cur]).toBe('Selected');
    expect(progress.fill[progress.labels.indexOf('Film')]).toBe(0);
    expect(getPrimaryActionConfig(deal, {}, false).type).toBe('passive');
  },
);

test('brand counter awaiting creator response keeps its counter label', () => {
  expect(orderStatus({ current_state: 'Awaiting Creator Response',
    private_offer: { pending: true, is_counter: true, party: 'creator' } }).label).toBe('Counteroffer pending');
});

test('initial invitation is awaiting creator, accepted terms allow filming', () => {
  expect(orderStatus({ current_state: 'Awaiting Creator Response' }).label).toBe('Awaiting you');
  const accepted = { current_state: 'Received - Content in Progress', private_offer: {} };
  expect(isOfferPending(accepted)).toBe(false);
  expect(orderStatus(accepted).label).toBe('Filming');
  const progress = roomProgress(accepted, false);
  expect(progress.labels[progress.cur]).toBe('Film');
});
