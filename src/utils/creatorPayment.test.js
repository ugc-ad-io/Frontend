import { creatorNetPayable, creatorOrderAmount } from './creatorPayment';

test('pending counter uses proposed price while accepted deals use funded price', () => {
  const deal = { private_offer: { pending: true, proposed_amount: 3000 },
    escrow: { held_amount: 1000 }, campaign: { budget_max: 1000 } };
  expect(creatorOrderAmount(deal)).toBe(3000);
  expect(creatorNetPayable({}, creatorOrderAmount(deal))).toBe(2400);
  expect(creatorOrderAmount({ ...deal, private_offer: {} })).toBe(1000);
  expect(creatorOrderAmount({ escrow: { held_amount: 0 }, campaign: { total_budget: 3000 } })).toBe(3000);
  expect(creatorOrderAmount({ private_offer: { pending: true, card: { fields: { modified_price: 3000 } } } })).toBe(3000);
});

test('held escrow previews the net creator amount after 20 percent', () => {
  expect(creatorNetPayable({}, 1000)).toBe(800);
  expect(creatorNetPayable({ deductions: [{ label: 'Commission', amount: 200 }] }, 1000)).toBe(800);
  expect(creatorNetPayable({ deductions: [{ label: 'Late delivery', amount: 50 }] }, 1000)).toBe(750);
});
test('settled values and configured fee overrides remain authoritative', () => {
  expect(creatorNetPayable({ net_payable: 0 }, 1000)).toBe(0);
  expect(creatorNetPayable({ net_payable: 900 }, 1000)).toBe(900);
  expect(creatorNetPayable({ creator_commission_percent: 25 }, 1000)).toBe(750);
});
