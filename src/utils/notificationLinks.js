const LEGACY_LINK_MAP = {
  '/creator/kyc': '/kyc',
  '/dashboard/creator/kyc': '/kyc',
  '/deals': '/my-deals',
  '/chat': '/messages',
  '/payouts': '/withdrawal',
  '/creator-dashboard': '/dashboard/creator',
  '/dashboard/creator/inbox': '/messages',
  '/dashboard/business/deals': '/dashboard/business/all-campaigns',
  '/admin/match-queue': '/dashboard/admin/campaigns',
  '/admin/campaigns': '/dashboard/admin/campaigns',
  '/dashboard/admin/flagged-messages': '/dashboard/admin/flagged',
};
export const resolveNotifLink = (link, notification, role) => {
  if (/^kyc\b/i.test(notification?.title || '') && (!link || link === '/settings')) return '/kyc';
  if (!link) {
    if (role !== 'creator') return null;
    if (notification?.deal_id) return `/my-deals?deal=${encodeURIComponent(notification.deal_id)}`;
    if (notification?.campaign_id) return `/my-deals?campaign=${encodeURIComponent(notification.campaign_id)}`;
    return null;
  }
  const value = String(link);
  if (value.split(/[?#]/)[0] === '/dashboard/business/pending-bids' && notification?.campaign_id) {
    const url = new URL(value, 'https://www.ugcad.io');
    url.searchParams.set('campaign', notification.campaign_id);
    return url.pathname + url.search + url.hash;
  }
  const suffixStart = value.search(/[?#]/);
  const path = (suffixStart < 0 ? value : value.slice(0, suffixStart)).replace(/\/+$/, '') || '/';
  const suffix = suffixStart < 0 ? '' : value.slice(suffixStart);
  const campaign = path.match(/^\/(?:dashboard\/business\/campaigns|campaigns)\/([^/]+)(?:\/shortlist)?$/);
  const adminCampaign = path.match(/^\/(?:admin|dashboard\/admin)\/campaigns\/[^/]+$/);
  // Deal notices used to point at the dashboard; open the deal they are about.
  if (['/creator-dashboard', '/dashboard/creator', '/my-deals', '/deals'].includes(path) && !/[?&](campaign|deal)=/.test(suffix)) {
    if (notification?.deal_id || notification?.campaign_id) {
      const url = new URL('/my-deals' + suffix, 'https://www.ugcad.io');
      url.searchParams.set(notification.deal_id ? 'deal' : 'campaign', notification.deal_id || notification.campaign_id);
      return url.pathname + url.search + url.hash;
    }
  }
  const target = campaign ? `/dashboard/business/campaign/${campaign[1]}`
    : adminCampaign ? '/dashboard/admin/campaigns'
      : LEGACY_LINK_MAP[path] || path;
  return target + suffix;
};
