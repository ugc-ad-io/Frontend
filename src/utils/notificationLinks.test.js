import { resolveNotifLink } from './notificationLinks';
test('legacy shipment links open the campaign with creator context', () => {
  expect(resolveNotifLink('/campaigns/brief-1?creator=c')).toBe('/dashboard/business/campaign/brief-1?creator=c');
  expect(resolveNotifLink('/dashboard/business/campaigns/brief-1')).toBe('/dashboard/business/campaign/brief-1');
  expect(resolveNotifLink('/dashboard/business/campaign/brief-1?creator=c')).toBe('/dashboard/business/campaign/brief-1?creator=c');
  expect(resolveNotifLink(null)).toBe(null);
});

test('old KYC notifications open verification instead of generic settings', () => {
  expect(resolveNotifLink('/settings', { title: 'KYC needs attention' })).toBe('/kyc');
  expect(resolveNotifLink('/settings', { title: 'KYC verified' })).toBe('/kyc');
  expect(resolveNotifLink('/settings', { title: 'Password changed' })).toBe('/settings');
});

test.each([
  ['/chat', '/messages'],
  ['/deals?campaign=c&creator=u#delivery', '/my-deals?campaign=c&creator=u#delivery'],
  ['/payouts/', '/withdrawal'],
  ['/creator-dashboard', '/dashboard/creator'],
  ['/dashboard/creator/inbox', '/messages'],
  ['/dashboard/business/deals', '/dashboard/business/all-campaigns'],
  ['/dashboard/business/campaigns/c/shortlist?creator=u#bids', '/dashboard/business/campaign/c?creator=u#bids'],
  ['/admin/campaigns/c', '/dashboard/admin/campaigns'],
  ['/dashboard/admin/campaigns/c', '/dashboard/admin/campaigns'],
  ['/admin/match-queue', '/dashboard/admin/campaigns'],
  ['/dashboard/admin/flagged-messages', '/dashboard/admin/flagged'],
  ['/unknown-page', '/unknown-page'],
])('old email path %s resolves to %s', (source, destination) => {
  expect(resolveNotifLink(source)).toBe(destination);
});


test('older creator deal notifications open the deal they are about', () => {
  expect(resolveNotifLink('/creator-dashboard', { campaign_id: 'brief-2' })).toBe('/my-deals?campaign=brief-2');
});

test.each(['/creator-dashboard', '/dashboard/creator', '/my-deals', '/deals'])('creator notice at %s opens its specific deal', link => {
  expect(resolveNotifLink(link + '?view=active#delivery', { campaign_id: 'brief-2' }))
    .toBe('/my-deals?view=active&campaign=brief-2#delivery');
});

test('a notice without a URL can open its deal, while explicit links retain their target', () => {
  expect(resolveNotifLink(null, { deal_id: 'campaign~creator' }, 'creator')).toBe('/my-deals?deal=campaign~creator');
  expect(resolveNotifLink(null, { campaign_id: 'brief' }, 'business')).toBeNull();
  expect(resolveNotifLink('/my-deals?campaign=original', { campaign_id: 'other' })).toBe('/my-deals?campaign=original');
});

test('Compare opens the notification campaign and preserves existing query and fragment', () => {
  expect(resolveNotifLink('/dashboard/business/pending-bids?view=all#bids', { campaign_id: 'brief-2' }))
    .toBe('/dashboard/business/pending-bids?view=all&campaign=brief-2#bids');
});
