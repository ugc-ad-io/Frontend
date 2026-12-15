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
  expect(referral.textContent).toBe('Referral codeUGCALICECopy code');
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await click(button('Copy code'));
  expect(writeText).toHaveBeenCalledWith('UGCALICE');
  expect(button('Copied')).toBeDefined();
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

test('edit lead data prefills contact details and saves only lead data', async () => {
  mockParams = 'tab=leads';
  Object.assign(current.leads[0], { website: 'acme.io', designation: 'Founder', monthly_budget: 23000 });
  await mount();
  await click(button('Acme')); await click(button('Edit lead data'));
  const field = label => [...host.querySelectorAll('[role=dialog] label')].find(el => el.querySelector('span')?.textContent === label).querySelector('input, select');
  expect(field('Brand name').value).toBe('Acme');
  expect(field('Contact person').value).toBe('Jane');
  expect(field('Email').value).toBe('owner@acme.io');
  expect(field('Designation').value).toBe('Founder');
  expect(field('Estimated monthly UGC budget (₹)').value).toBe('23000');
  await setValue(field('Brand name'), 'Acme Studio');
  await setValue(field('Email'), 'new@acme.io');
  await setValue(field('Phone / WhatsApp'), '9123456789');
  await setValue(field('Estimated monthly UGC budget (₹)'), '25000.50');
  await setValue(field('Lead source'), 'referral');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.patch).toHaveBeenCalledWith(expect.stringContaining('/sales/leads/l1'), {
    brand_name: 'Acme Studio', contact_person: 'Jane', designation: 'Founder', email: 'new@acme.io',
    phone: '9123456789', website: 'acme.io', industry: 'Skincare', monthly_budget: 25000.5, source: 'referral',
  });
  expect(host.querySelector('[role=dialog]')).toBeNull();
});

test('cancel lead data edits leaves the lead unchanged', async () => {
  mockParams = 'tab=leads'; await mount();
  await click(button('Acme')); await click(button('Edit lead data'));
  await setValue(host.querySelector('[role=dialog] input'), 'Unsaved brand');
  await click(button('Cancel'));
  expect(axios.patch).not.toHaveBeenCalled();
  await click(button('Acme')); await click(button('Edit lead data'));
  expect(host.querySelector('[role=dialog] input').value).toBe('Acme');
});

test('deleting a lead requires confirmation and removes it from the board', async () => {
  mockParams = 'tab=leads'; axios.delete.mockResolvedValue({ data: { success: true } });
  await mount(); await click(button('Acme')); await click(button('Delete lead'));
  expect(host.querySelector('[role=dialog]').getAttribute('aria-label')).toBe('Delete lead');
  expect(host.textContent).toContain('Existing brand accounts, payments and commission history will be kept.');
  expect(axios.delete).not.toHaveBeenCalled();
  await click(button('Cancel'));
  expect(axios.delete).not.toHaveBeenCalled();
  await click(button('Acme')); await click(button('Delete lead'));
  current = { ...current, leads: [] };
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.delete).toHaveBeenCalledWith(expect.stringContaining('/sales/leads/l1'));
  expect(host.querySelector('[role=dialog]')).toBeNull();
  expect(button('Acme')).toBeUndefined();
});

test('a failed deletion keeps the confirmation open and allows retry', async () => {
  mockParams = 'tab=leads'; axios.delete.mockRejectedValueOnce(new Error('Delete failed'));
  await mount(); await click(button('Acme')); await click(button('Delete lead'));
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(host.querySelector('[role=dialog]')).not.toBeNull();
  expect(button('Delete lead').disabled).toBe(false);
  await click(button('Cancel'));
  expect(button('Acme')).toBeDefined();
});

test('linked brand identity stays in the business profile and failed edits remain open', async () => {
  mockParams = 'tab=leads'; current.leads[0].brand_id = 'b1';
  await mount(); await click(button('Acme')); await click(button('Edit lead data'));
  const inputs = host.querySelectorAll('[role=dialog] input');
  expect(inputs[0].disabled).toBe(true); expect(inputs[1].disabled).toBe(true);
  axios.patch.mockRejectedValueOnce(new Error('Failed to save'));
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.patch.mock.calls[0][1]).not.toHaveProperty('brand_name');
  expect(axios.patch.mock.calls[0][1]).not.toHaveProperty('contact_person');
  expect(host.querySelector('[role=dialog]')).not.toBeNull();
  expect(button('Save').disabled).toBe(false);
});

test('manager filters leads by salesperson, combines filters and clears them', async () => {
  mockUser.admin_role = 'sales_manager'; current = workspace(true); mockParams = 'tab=leads';
  current.leads.push({ ...current.leads[0], id: 'l2', brand_name: 'Other brand', salesperson_id: 'former', salesperson_name: 'Former rep', status: 'submitted' });
  await mount();
  const salesperson = host.querySelector('[aria-label="Filter by salesperson"]');
  expect(button('Clear')).toBeUndefined();
  expect([...salesperson.options].map(option => option.textContent)).toContain('Former rep');
  await setValue(salesperson, 'former');
  expect(button('Acme')).toBeUndefined();
  expect(button('Other brand')).toBeDefined();
  expect(host.textContent).toContain('1 records');
  await setValue(host.querySelector('[aria-label="Filter by status"]'), 'contacted');
  expect(host.textContent).toContain('No matching brands or leads');
  await click(button('Clear'));
  expect(salesperson.value).toBe('');
  expect(button('Clear')).toBeUndefined();
  expect(button('Acme')).toBeDefined();
  expect(button('Other brand')).toBeDefined();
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
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/sales/settings'), { commission_percent: 7, dormant_days: 30, inactivity_days: 60, low_wallet_amount: 2500, first_recharge_email_enabled: false, first_recharge_email_days: 7 });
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

test.each(['overview', 'leads', 'brands', 'followups', 'earnings', 'assets', 'disputes', 'performance', 'team', 'audit', 'settings'])('lead creation and import appear only on Overview and Leads: %s', async tab => {
  mockUser.admin_role = 'sales_manager'; current = workspace(true); mockParams = `tab=${tab}`;
  await mount();
  expect(Boolean(button('Import CSV'))).toBe(['overview', 'leads'].includes(tab));
  expect(Boolean(button('Add lead'))).toBe(['overview', 'leads'].includes(tab));
});

test('manager Leads board groups stages, filters all executives and sorts cards', async () => {
  mockUser.admin_role = 'sales_manager'; current = workspace(true); mockParams = 'tab=leads';
  const original = current.leads[0];
  current.members.push({ id: 'bob', name: 'Bob', admin_role: 'sales' });
  current.leads = [
    { ...original, id: 'l1', brand_name: 'Acme', created_at: '2026-12-01T00:00:00Z', recharge_value: 1000 },
    { ...original, id: 'l2', brand_name: 'Zeta', created_at: '2026-12-03T00:00:00Z', salesperson_id: 'bob', salesperson_name: 'Bob', recharge_value: 9000 },
    { ...original, id: 'l3', brand_name: 'Beta', created_at: '2026-12-02T00:00:00Z', recharge_value: 3000 },
  ];
  await mount();
  const cardNames = () => [...host.querySelectorAll('.sales-board-card > strong')].map(el => el.textContent);
  expect(host.querySelectorAll('.sales-board-column').length).toBe(8);
  expect(host.querySelector('[aria-label="Contacted stage"] header span').textContent).toBe('3 leads');
  expect(cardNames()).toEqual(['Zeta', 'Beta', 'Acme']);
  await setValue(host.querySelector('[aria-label="Sort performance"]'), 'oldest');
  expect(cardNames()).toEqual(['Acme', 'Beta', 'Zeta']);
  await setValue(host.querySelector('[aria-label="Sort performance"]'), 'name_asc');
  expect(cardNames()).toEqual(['Acme', 'Beta', 'Zeta']);
  await setValue(host.querySelector('[aria-label="Sort performance"]'), 'recharge_desc');
  expect(cardNames()).toEqual(['Zeta', 'Beta', 'Acme']);
  await setValue(host.querySelector('[aria-label="Filter performance by salesperson"]'), 'bob');
  expect(cardNames()).toEqual(['Zeta']);
  await setValue(host.querySelector('[aria-label="Search performance by name"]'), 'No matching name');
  expect(cardNames()).toEqual([]);
  expect(host.textContent).toContain('0 of 3 leads');
  await click(button('Clear filters'));
  await setValue(host.querySelector('[aria-label="Search performance by name"]'), 'acme');
  expect(cardNames()).toEqual(['Acme']);
  await click(host.querySelector('.sales-board-card'));
  expect(host.querySelector('[role=dialog]')).not.toBeNull();
  expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/sales/leads/l1'));
});

test.each(['sales', 'sales_manager'])('%s can request a discount directly from Discount requests', async role => {
  mockUser.admin_role = role; current = workspace(role === 'sales_manager'); mockParams = 'tab=approvals';
  current.leads[0].brand_id = 'brand-1';
  current.leads.push({ ...current.leads[0], id: 'unsigned-lead', brand_id: null, brand_name: 'Not signed up' });
  await mount();
  await click(button('Add discount request'));
  expect([...host.querySelector('[role=dialog] select').options].map(option => option.textContent)).toEqual(['Choose a brand', '+ New brand (not signed up)', 'Acme', 'Not signed up (not signed up)']);
  await setValue(host.querySelector('[role=dialog] input[type=number]'), '10');
  await setValue(host.querySelector('[role=dialog] textarea'), 'Client offer');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/sales/leads/l1/discounts'), { percent: 10, reason: 'Client offer' });
  expect(button('Approve')).toBeUndefined();
});

test.each(['sales', 'sales_manager'])('%s can request an offer for a new brand before signup', async role => {
  mockUser.admin_role = role; current = workspace(role === 'sales_manager'); current.leads = []; mockParams = 'tab=approvals';
  axios.post.mockImplementation(url => Promise.resolve({ data: url.endsWith('/leads') ? { lead: { id: 'prospect-1' }, warnings: [] } : { success: true } }));
  await mount();
  expect(button('Add discount request').disabled).toBe(false);
  await click(button('Add discount request'));
  await setValue(host.querySelector('[role=dialog] select'), 'new');
  const field = text => [...host.querySelectorAll('label')].find(label => label.querySelector('span')?.textContent === text).querySelector('input');
  await setValue(field('New brand name'), 'Future Brand');
  await setValue(field('Brand signup email'), 'owner@future.io');
  await setValue(field('Discount on UGCAD platform commission (%)'), '10');
  await setValue(host.querySelector('textarea'), 'Pitch offer');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/sales\/leads$/), expect.objectContaining({ brand_name: 'Future Brand', email: 'owner@future.io', request_id: expect.any(String) }));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/leads/prospect-1/discounts'), { percent: 10, reason: 'Pitch offer' });
});

test('super admin sees discount requests with brand names and can approve', async () => {
  mockUser.admin_role = 'founder'; current = workspace(true, true); mockParams = 'tab=approvals';
  current.discounts = [{ id: 'discount-1', lead_id: 'removed-lead', brand_name: 'Historical Brand', percent: 10, reason: 'Client offer', status: 'pending', created_at: '2026-12-14T00:00:00Z' }];
  await mount();
  expect(host.textContent).toContain('Historical Brand');
  expect(button('Reject')).toBeDefined();
  await click(button('Approve'));
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/sales/discounts/discount-1/decision'), { decision: 'approved', notes: '' });
});

test.each(['sales', 'sales_manager', 'founder'])('managers hide Raise dispute; %s keeps the disputes page', async role => {
  mockUser.admin_role = role; current = workspace(role !== 'sales', role === 'founder'); mockParams = 'tab=disputes';
  current.disputes = [{ id: 'dispute-1', lead_id: 'l1', reason: 'Ownership check', status: 'open' }];
  await mount();
  expect(host.textContent).toContain('Brand ownership disputes');
  expect(Boolean(button('Raise dispute'))).toBe(role !== 'sales_manager');
  expect(Boolean(button('Resolve dispute'))).toBe(role !== 'sales');
});

test.each(['sales', 'sales_manager', 'founder'])('%s can add a shared sales asset from the assets page', async role => {
  mockUser.admin_role = role; current = workspace(role !== 'sales', role === 'founder'); mockParams = 'tab=assets';
  await mount();
  await click(button('Add asset'));
  const dialog = host.querySelector('[role=dialog]');
  expect(dialog.querySelector('input[type=file]')).not.toBeNull();
  await setValue(dialog.querySelector('input'), 'Pitch deck');
  await setValue(dialog.querySelector('textarea'), 'Our brand pitch');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/sales/assets'), {
    title: 'Pitch deck', kind: 'pitch_deck', url: '', content: 'Our brand pitch',
  });
});

test.each(['sales_manager', 'founder'])('%s filters every Team performance metric by salesperson and period', async role => {
  mockUser.admin_role = role; current = workspace(true, role === 'founder'); mockParams = 'tab=performance';
  current.members.push({ id: 'bob', name: 'Bob', admin_role: 'sales' });
  axios.get.mockImplementation((url, config) => Promise.resolve({ data: url.endsWith('/analytics') ? {
    leaderboard: [{ salesperson_id: config?.params.salesperson_id || 'alice', name: config?.params.salesperson_id === 'bob' ? 'Bob' : 'Alice', recharge_count: 1, recharge_value: 10000 }],
    funnel: { submitted: config?.params.salesperson_id ? 1 : 3 }, sources: {}, average_lead_to_recharge_days: 2,
  } : current }));
  await mount();
  await setValue(host.querySelector('[aria-label="Filter team performance by salesperson"]'), 'bob');
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringContaining('/sales/analytics'), { params: { period: 'monthly', salesperson_id: 'bob' } });
  expect(host.querySelector('.sales-rank strong').textContent).toBe('Bob');
  expect(host.querySelector('.sales-funnel strong').textContent).toBe('1');
  await setValue(host.querySelector('[aria-label="Leaderboard period"]'), 'weekly');
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringContaining('/sales/analytics'), { params: { period: 'weekly', salesperson_id: 'bob' } });
  await setValue(host.querySelector('[aria-label="Filter team performance by salesperson"]'), '');
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringContaining('/sales/analytics'), { params: { period: 'weekly' } });
  expect(host.querySelector('.sales-funnel strong').textContent).toBe('3');
});

test('an older analytics response cannot replace the selected salesperson', async () => {
  mockUser.admin_role = 'sales_manager'; current = workspace(true); mockParams = 'tab=performance';
  current.members.push({ id: 'bob', name: 'Bob', admin_role: 'sales' });
  let finishAlice;
  const stats = person => ({ leaderboard: [{ salesperson_id: person, name: person, recharge_count: 1, recharge_value: 10000 }], funnel: {}, sources: {}, average_lead_to_recharge_days: null });
  axios.get.mockImplementation((url, config) => {
    if (!url.endsWith('/analytics')) return Promise.resolve({ data: current });
    if (config?.params.salesperson_id === 'alice') return new Promise(resolve => { finishAlice = resolve; });
    return Promise.resolve({ data: stats(config?.params.salesperson_id || 'all') });
  });
  await mount();
  await setValue(host.querySelector('[aria-label="Filter team performance by salesperson"]'), 'alice');
  await setValue(host.querySelector('[aria-label="Filter team performance by salesperson"]'), 'bob');
  await act(async () => finishAlice({ data: stats('alice') }));
  expect(host.querySelector('.sales-rank strong').textContent).toBe('bob');
});

test.each(['sales_manager', 'founder'])('%s reads friendly audit history and filters by person and date order', async role => {
  mockUser.admin_role = role; current = workspace(true, role === 'founder'); mockParams = 'tab=audit';
  const entries = [
    { id: 'audit-new', actor_id: 'root', actor_name: 'Admin Master', action: 'workspace.viewed', created_at: '2026-12-14T12:00:00Z', before: null, after: { lead_count: 3 } },
    { id: 'audit-old', actor_id: 'alice', actor_name: 'Alice', action: 'team.changed', target_id: 'alice', created_at: '2026-12-13T12:00:00Z', before: { sales_manager_id: null }, after: { sales_manager_id: 'manager', request_id: 'internal-request-id' }, reason: 'Team update' },
  ];
  axios.get.mockImplementation(url => Promise.resolve({ data: url.endsWith('/audit') ? entries : current }));
  await mount();
  const rows = () => [...host.querySelectorAll('.sales-audit-table tbody tr')];
  expect(rows()[0].textContent).toContain('Opened Sales workspace');
  expect(rows()[0].textContent).toContain('Leads visible');
  expect(rows()[1].textContent).toContain('Changed Sales Manager');
  expect(rows()[1].textContent).toContain('Not assigned');
  expect(rows()[1].textContent).toContain('Manager');
  expect(host.querySelector('pre')).toBeNull();
  for (const code of ['workspace.viewed', 'team.changed', 'sales_manager_id', 'lead_count', 'internal-request-id']) expect(host.textContent).not.toContain(code);
  await setValue(host.querySelector('[aria-label="Sort audit history"]'), 'oldest');
  expect(rows()[0].textContent).toContain('Alice');
  await setValue(host.querySelector('[aria-label="Filter audit by person"]'), 'root');
  expect(rows()).toHaveLength(1);
  expect(rows()[0].textContent).toContain('Admin Master');
  await click(button('Clear filters'));
  expect(rows()).toHaveLength(2);
  expect(rows()[0].textContent).toContain('Admin Master');
});


test.each(['sales', 'sales_manager', 'founder'])('%s can copy the approved discount code', async role => {
  mockUser.admin_role = role; current = workspace(role !== 'sales', role === 'founder'); mockParams = 'tab=approvals';
  current.discounts = [{ id: 'offer', lead_id: 'l1', percent: 21, status: 'approved', discount_code: 'UGCD1234', reason: 'Pitch', decision_notes: 'Approved for the launch', created_at: '2026-12-14T00:00:00Z' }];
  const copy = jest.fn().mockResolvedValue(); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: copy } });
  await mount(); expect(host.textContent).toContain('UGCD1234');
  const card = host.querySelector('.sales-discount-card');
  expect(card.querySelector('h3').textContent).toBe('Acme');
  expect([...card.querySelectorAll('dt')].map(el => el.textContent)).toEqual(['Request reason', 'Review notes']);
  expect([...card.querySelectorAll('dd')].map(el => el.textContent)).toEqual(['Pitch', 'Approved for the launch']);
  expect(card.querySelector('.sales-stage').textContent).toBe('Approved');
  await click(button('Copy code')); expect(copy).toHaveBeenCalledWith('UGCD1234');
});


test('Team performance combines source and custom dates and clears every filter', async () => {
  mockUser.admin_role = 'sales_manager'; current = workspace(true); mockParams = 'tab=performance';
  const stats = { leaderboard: [{ salesperson_id: 'bob', name: 'Bob', recharge_count: 2, recharge_value: 200 }, { salesperson_id: 'alice', name: 'Alice', recharge_count: 1, recharge_value: 100 }], funnel: {}, sources: {}, average_lead_to_recharge_days: null };
  axios.get.mockImplementation(url => Promise.resolve({ data: url.endsWith('/analytics') ? stats : current }));
  await mount();
  await setValue(host.querySelector('[aria-label="Filter team performance by source"]'), 'referral');
  await setValue(host.querySelector('[aria-label="Leaderboard period"]'), 'custom');
  expect(host.textContent).toContain('Choose From and To dates');
  await setValue(host.querySelector('[aria-label="Team performance from date"]'), '2026-12-01');
  await setValue(host.querySelector('[aria-label="Team performance to date"]'), '2026-12-14');
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringContaining('/analytics'), { params: { period: 'custom', source: 'referral', from_date: '2026-12-01', to_date: '2026-12-14' } });
  await setValue(host.querySelector('[aria-label="Sort team leaderboard"]'), 'name_asc');
  expect(host.querySelector('.sales-rank strong').textContent).toBe('Alice');
  await setValue(host.querySelector('[aria-label="Sort team leaderboard"]'), 'count_desc');
  expect(host.querySelector('.sales-rank strong').textContent).toBe('Bob');
  await click([...host.querySelectorAll('.sales-performance-controls button')].find(b => b.textContent === 'Clear filters'));
  expect(host.querySelector('[aria-label="Filter team performance by source"]').value).toBe('');
  expect(host.querySelector('[aria-label="Leaderboard period"]').value).toBe('monthly');
  expect(axios.get).toHaveBeenLastCalledWith(expect.stringContaining('/analytics'), { params: { period: 'monthly' } });
});


test('audit activity and India date filters combine without rendering technical data', async () => {
  mockUser.admin_role = 'founder'; current = workspace(true, true); mockParams = 'tab=audit';
  const entries = [
    { id: 'one', actor_id: 'alice', action: 'workspace.viewed', created_at: '2026-12-13T18:30:00Z', after: { lead_count: 3 } },
    { id: 'two', actor_id: 'alice', action: 'lead.viewed', created_at: '2026-12-13T18:29:59Z' },
    { id: 'three', actor_id: 'alice', action: 'team.changed', created_at: '2026-12-14T18:30:00Z', after: { sales_manager_id: 'manager' } },
  ];
  axios.get.mockImplementation(url => Promise.resolve({ data: url.endsWith('/audit') ? entries : current }));
  await mount();
  await setValue(host.querySelector('[aria-label="Audit from date"]'), '2026-12-14');
  await setValue(host.querySelector('[aria-label="Audit to date"]'), '2026-12-14');
  expect(host.querySelectorAll('.sales-audit-table tbody tr')).toHaveLength(1);
  expect(host.querySelector('.sales-audit-table').textContent).toContain('Opened Sales workspace');
  await setValue(host.querySelector('[aria-label="Filter audit by activity"]'), 'lead.viewed');
  expect(host.textContent).toContain('No audit entries match these filters.');
  await click(button('Clear filters'));
  expect(host.querySelectorAll('.sales-audit-table tbody tr')).toHaveLength(3);
  for (const code of ['workspace.viewed', 'lead.viewed', 'team.changed', 'lead_count', 'sales_manager_id']) expect(host.querySelector('.sales-audit-table').textContent).not.toContain(code);
  expect(host.querySelector('pre')).toBeNull();
});


test('executive Leads board shows only their own cards and no salesperson selector', async () => {
  mockParams = 'tab=leads';
  current.leads.push({ ...current.leads[0], id: 'other', brand_name: 'Other brand', salesperson_id: 'bob', salesperson_name: 'Bob' });
  await mount();
  expect([...host.querySelectorAll('.sales-board-card > strong')].map(el => el.textContent)).toEqual(['Acme']);
  const board = host.querySelector('.sales-performance');
  expect(board.textContent).not.toContain('Bob');
  expect(board.querySelector('[aria-label="Filter performance by salesperson"]')).toBeNull();
});

test('Performance keeps team metrics without the lead cards', async () => {
  mockUser.admin_role = 'sales_manager'; current = workspace(true); mockParams = 'tab=performance';
  await mount();
  expect(host.textContent).toContain('Team performance');
  expect(host.querySelector('.sales-board')).toBeNull();
});


test('lead progress shows approval date and pending first recharge', async () => {
  mockParams = 'tab=leads';
  Object.assign(current.leads[0], { brand_id: 'brand-1', status: 'approved', approval_status: 'approved', recharge_count: 0,
    approved_at: '2026-12-10T10:30:00Z', milestones: [{ stage: 'signed_up', at: '2026-12-09T10:30:00Z' }, { stage: 'approved', at: '2026-12-10T10:30:00Z' }] });
  await mount();
  expect(host.querySelector('.sales-board').textContent).toContain('First recharge pending');
  await click(button('Acme'));
  const progress = host.querySelector('[aria-label="Lead progress"]');
  expect(progress.textContent).toContain('First recharge pending');
  expect(progress.textContent).toContain('10 Dec 2026');
  expect(progress.querySelectorAll('li').length).toBe(2);
});

test('lead progress keeps approval and recharge dates and handles missing historic dates', async () => {
  mockParams = 'tab=leads';
  Object.assign(current.leads[0], { brand_id: 'brand-1', status: 'first_recharge', approval_status: 'approved', recharge_count: 1,
    last_recharge_at: '2026-12-12T10:30:00Z', milestones: [{ stage: 'approved', at: null }, { stage: 'first_recharge', at: '2026-12-12T10:30:00Z', amount: 5000 }] });
  await mount();
  await click(button('Acme'));
  const progress = host.querySelector('[aria-label="Lead progress"]');
  expect(progress.textContent).not.toContain('First recharge pending');
  expect(progress.textContent).toContain('Date not recorded');
  expect(progress.textContent).toContain('12 Dec 2026');
  expect(progress.textContent).toContain('5,000');
});


test('super admin enables first recharge email reminders and sets the day limit', async () => {
  mockUser.admin_role = 'founder'; current = workspace(true, true); mockParams = 'tab=settings';
  await mount();
  await click(button('Edit settings'));
  await setValue(host.querySelector('[aria-label="Recharge email reminders"]'), 'on');
  const days = [...host.querySelectorAll('label')].find(label => label.textContent.startsWith('Email after no recharge')).querySelector('input');
  await setValue(days, '5');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/sales/settings'), expect.objectContaining({ first_recharge_email_enabled: true, first_recharge_email_days: 5 }));
});
