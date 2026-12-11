import { isOpenForBids, isCampaignOnHold, canHoldHiring } from './campaignCreators';

test('a private brief is never open for bids or listed in Browse', () => {
  expect(isOpenForBids({ status: 'active', creators_wanted: 1 })).toBe(true);
  expect(isOpenForBids({ status: 'active', creators_wanted: 1, visibility: 'private' })).toBe(false);
});

test('hiring holds hide open briefs without removing hired creators or their work status', () => {
  const c = { status: 'active', creators_wanted: 3, selected_creators: ['hired'], hiring_on_hold: true };
  expect(isOpenForBids(c)).toBe(false);
  expect(isCampaignOnHold(c)).toBe(true);
  expect(canHoldHiring(c)).toBe(true);
  expect(isOpenForBids({ ...c, hiring_on_hold: false })).toBe(true);
  expect(canHoldHiring({ ...c, creators_wanted: 1 })).toBe(false);
});
