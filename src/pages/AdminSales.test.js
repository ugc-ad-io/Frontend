import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import AdminSales from './AdminSales';
import { visibleAdminTabs } from '../components/AdminSidebar';

let mockParams = '';
let mockUser = { id: 'alice', role: 'admin', admin_role: 'sales' };
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), patch: jest.fn(), delete: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), message: jest.fn() } }));
jest.mock('../App', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('../components/AdminLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('react-router-dom', () => ({ useSearchParams: () => {
  const [search, setSearch] = require('react').useState(mockParams);
  return [new URLSearchParams(search), (value) => setSearch(new URLSearchParams(value).toString())];
} }));

const workspace = (manage = false, root = false) => ({
  can_manage: manage, is_super_admin: root, settings: { commission_percent: 5, inactivity_days: 60, dormant_days: 30, low_wallet_amount: 2500 },
  referral_code: 'UGCALICE', earnings: { pending: 0, approved: 500, paid: 0 }, targets: [], assets: [], alerts: [], disputes: [], discounts: [],
  members: [{ id: 'alice', name: 'Alice', admin_role: 'sales' }, { id: 'manager', name: 'Manager', admin_role: 'sales_manager' }],
  leads: [{ id: 'l1', brand_name: 'Acme', email: 'owner@acme.io', phone: '9876543210', contact_person: 'Jane',
    industry: 'Skincare', status: 'contacted', source: 'cold_outreach', salesperson_id: 'alice', salesperson_name: 'Alice', created_at: '2026-12-01T00:00:00Z', last_activity_at: '2026-12-02T00:00:00Z' }],
  ledger: [{ id: 'recharge:tx', brand_id: 'b1', brand_name: 'Acme', salesperson_id: 'alice', transaction_id: 'tx', recharge_amount: 10000, commission_amount: 500, commission_percent: 5, status: 'approved', created_at: '2026-12-11T00:00:00Z' }],
  lost_reasons: ['No budget', 'Not interested'],
});
let host; let root; let current;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const click = el => act(async () => el.click());
const button = label => [...host.querySelectorAll('button')].find(el => el.textContent === label);
const setValue = (el, value) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const mount = () => act(async () => root.render(<AdminSales />));
beforeEach(() => {
  jest.clearAllMocks(); mockParams = ''; mockUser = { id: 'alice', role: 'admin', admin_role: 'sales' };
  current = workspace();
  axios.get.mockImplementation(url => Promise.resolve({ data: url.includes('/leads/') ? { lead: current.leads[0], activities: [] } : url.endsWith('/analytics') ? { leaderboard: [], funnel: {}, sources: {}, average_lead_to_recharge_days: null } : url.endsWith('/audit') ? [] : current }));
  axios.post.mockResolvedValue({ data: { success: true, warnings: [] } }); axios.put.mockResolvedValue({ data: {} });
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

test('executive sees referrals and earnings without manager tools or priority tags', async () => {
  await mount();
  expect(host.textContent).toContain('UGCALICE');
  const referral = host.querySelector('.sales-referral');
  expect(referral.textContent).toBe('UGCALICECopy code');
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await click(button('Copy code'));
  expect(writeText).toHaveBeenCalledWith('UGCALICE');
  expect(host.textContent).not.toContain('Hot');
  expect(button('Performance')).toBeUndefined();
  expect(button('Team & targets')).toBeUndefined();
  expect(button('Settings')).toBeUndefined();
  expect(visibleAdminTabs(mockUser).map(t => t.id)).toEqual(['sales']);
  expect(visibleAdminTabs({ ...mockUser, admin_role: 'sales_manager' }).map(t => t.id)).toEqual(['sales']);
});

test('leads expose assigned contact details and log follow-up activity', async () => {
  mockParams = 'tab=leads'; await mount();
  await click(button('Acme'));
  expect(host.textContent).toContain('9876543210');
  expect(host.textContent).toContain('owner@acme.io');
  await click(button('Log activity'));
  await setValue(host.querySelector('textarea'), 'Discussed next campaign');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/sales/leads/l1/activities'), expect.objectContaining({ kind: 'note', message: 'Discussed next campaign', request_id: expect.any(String) }));
});

test('manager can record external payments and cannot see rate settings', async () => {
  mockUser.admin_role = 'sales_manager'; current = workspace(true); mockParams = 'tab=earnings'; await mount();
  expect(button('Settings')).toBeUndefined();
  await click(button('Mark paid'));
  expect(host.textContent).toContain('does not send money');
  await setValue(host.querySelector('input[type=text]'), 'UPI-123');
  await setValue(host.querySelector('input[type=date]'), '2026-01-01');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/sales/commissions/recharge%3Atx/paid'), expect.objectContaining({ reference: 'UPI-123' }));
});

test('super admin can change the global future recharge rate', async () => {
  mockUser.admin_role = 'founder'; current = workspace(true, true); mockParams = 'tab=settings'; await mount();
  await click(button('Edit settings'));
  await setValue(host.querySelector('input[type=number]'), '7');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/sales/settings'), { commission_percent: 7, dormant_days: 30, inactivity_days: 60, low_wallet_amount: 2500 });
});

test('lost stages and lead search have meaningful empty states', async () => {
  mockParams = 'tab=leads'; await mount();
  await setValue(host.querySelector('[aria-label="Search leads"]'), 'Other brand');
  expect(host.textContent).toContain('No matching brands or leads');
  await click(button('Clear'));
  expect(button('Acme')).toBeDefined();
  await click(button('Acme')); await click(button('Update lead'));
  const select = host.querySelector('[role=dialog] select');
  expect([...select.options].map(o => o.value)).toEqual(['submitted', 'contacted', 'demo_done', 'lost']);
  await setValue(select, 'lost');
  expect(host.querySelectorAll('[role=dialog] select').length).toBe(2);
});
