import { creatorVerificationById } from './creatorVerification';

const campaigns = [
  { bids: [{ creator_id: 'leena', creator_kyc_verified: true }] },
  { bids: [{ creator_id: 'leena' }, { creator_id: 'other', creator_kyc_verified: false }] },
];

test('the same creator has one verification value across campaign rows', () => {
  const values = creatorVerificationById(campaigns);
  expect(values.get('leena')).toBe(true);
  expect(values.get('other')).toBe(false);
});

test('current profile overrides stale bid snapshots in either direction', () => {
  expect(creatorVerificationById(campaigns, [{ id: 'leena', kyc_verified: false }]).get('leena')).toBe(false);
  expect(creatorVerificationById(campaigns, [{ id: 'other', kyc_verified: true }]).get('other')).toBe(true);
  expect(creatorVerificationById(campaigns, [{ id: 'leena' }]).get('leena')).toBe(true);
});

test('matches numeric and string ids and leaves unknown creators unverified', () => {
  const values = creatorVerificationById([{ bids: [{ creator_id: 42, creator_kyc_verified: true }] }], [{ id: '42', kyc_verified: false }]);
  expect(values.get('42')).toBe(false);
  expect(values.get('unknown')).toBeUndefined();
});
