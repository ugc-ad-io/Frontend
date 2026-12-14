import { creatorNetPayable } from './creatorPayment';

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
