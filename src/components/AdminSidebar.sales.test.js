import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import AdminSidebar from './AdminSidebar';

let mockUser;
let mockPhone = false;
let mockLocation;
jest.mock('react-router-dom', () => ({
  useLocation: () => mockLocation,
  NavLink: ({ to, children, end, ...props }) => <a href={to} {...props}>{children}</a>,
}));
jest.mock('../App', () => ({ useAuth: () => ({ user: mockUser, logout: jest.fn() }) }));
jest.mock('../lib/useIsPhone', () => () => mockPhone);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const labels = ['Overview', 'Leads', 'Brands', 'Follow-ups', 'Earnings', 'Sales assets', 'Demo brand', 'Ownership disputes'];
function Harness() {
  const [location, setLocation] = React.useState(new URL('/dashboard/admin/sales?tab=followups', 'http://test'));
  mockLocation = location;
  return <><AdminSidebar user={mockUser} activeTab="sales" onTabClick={tab => setLocation(new URL(`/dashboard/admin/${tab.slug}`, 'http://test'))} />
    <output>{location.pathname + location.search}</output></>;
}
beforeEach(() => {
  mockUser = { id: 'alice', role: 'admin', admin_role: 'sales' }; mockPhone = false;
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const mount = () => act(async () => root.render(<Harness />));
const click = element => act(async () => element.click());

test('all executive sections navigate from the sidebar and highlight the selected query', async () => {
  await mount();
  const group = host.querySelector('[aria-label="Sales sections"]');
  expect([...group.querySelectorAll('button')].map(b => b.textContent)).toEqual(labels);
  expect(group.querySelector('[aria-current="page"]').textContent).toBe('Follow-ups');
  await click(group.querySelector('[data-testid="sales-nav-earnings"]'));
  expect(host.querySelector('output').textContent).toBe('/dashboard/admin/sales?tab=earnings');
  expect(group.querySelector('[aria-current="page"]').textContent).toBe('Earnings');
  await click(group.querySelector('[data-testid="sales-nav-overview"]'));
  expect(host.querySelector('output').textContent).toBe('/dashboard/admin/sales');
});

test.each([['sales_manager', false], ['founder', true]])('%s keeps management links and founder-only settings', async (role, settings) => {
  mockUser.admin_role = role; await mount();
  const group = host.querySelector('[aria-label="Sales sections"]');
  expect(group.textContent).toContain('Performance');
  expect(group.textContent).toContain('Team & targets');
  expect(group.textContent).toContain('Discount requests');
  expect(group.textContent).toContain('Audit history');
  expect(!!group.querySelector('[data-testid="sales-nav-settings"]')).toBe(settings);
});

test('phone More menu exposes every Sales section and closes after query navigation', async () => {
  mockPhone = true; await mount();
  await click([...host.querySelectorAll('button')].find(b => b.textContent === 'More'));
  const menu = host.querySelector('[role="dialog"]');
  expect(menu).not.toBeNull();
  labels.forEach(label => expect(menu.textContent).toContain(label));
  expect(menu.textContent).not.toContain('Performance');
  await click(menu.querySelector('[data-testid="more-sales-nav-brands"]'));
  expect(host.querySelector('output').textContent).toBe('/dashboard/admin/sales?tab=brands');
  expect(host.querySelector('[role="dialog"]')).toBeNull();
});
