import { isFounder } from './adminRoles';

const SECTIONS = [
  ['overview', 'Overview'], ['leads', 'Leads'], ['brands', 'Brands'],
  ['followups', 'Follow-ups'], ['earnings', 'Earnings'], ['assets', 'Sales assets'],
  ['demo', 'Demo brand'], ['disputes', 'Ownership disputes'],
];
const MANAGEMENT = [
  ['performance', 'Performance'], ['team', 'Team & targets'],
  ['approvals', 'Discount requests'], ['audit', 'Audit history'],
];

export function salesNavigation(user) {
  const founder = isFounder(user);
  return [...SECTIONS, ...(founder || user?.admin_role === 'sales_manager' ? MANAGEMENT : []),
    ...(founder ? [['settings', 'Settings']] : [])].map(([section, label]) => ({
      id: `sales-${section}`, section, label, slug: section === 'overview' ? 'sales' : `sales?tab=${section}`,
      testId: `sales-nav-${section}`,
    }));
}
