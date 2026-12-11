import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import SupportChatHost, { SupportDesk } from './SupportDesk';
import { openSupportTicket } from '../utils/supportEvents';
import { visibleAdminTabs } from './AdminSidebar';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn() }));
let mockUser;
jest.mock('../App', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('react-router-dom', () => ({ useLocation: () => ({ pathname: '/' }), useNavigate: () => jest.fn(), NavLink: () => null }));
jest.mock('../lib/useIsPhone', () => () => false);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host; let root;
const ticket = { id: 'ticket-one', subject: 'Shipment help', status: 'open', requester_name: 'Creator One', requester_role: 'creator', campaign_name: 'Face wash', updated_at: '2026-12-11T10:00:00Z' };
const message = { id: 'message-one', sender_id: 'creator', sender_name: 'Creator One', sender_role: 'creator', message: 'Where is my parcel?', created_at: '2026-12-11T10:00:00Z' };
const click = (node) => act(async () => node.click());
const fill = async (node, value) => act(async () => {
  const prototype = node.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value').set.call(node, value);
  node.dispatchEvent(new Event('input', { bubbles: true }));
});
const submit = () => act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
beforeEach(() => {
  mockUser = { id: 'creator', role: 'creator' };
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  axios.get.mockImplementation(async (url) => ({ data: /\/ticket-one$/.test(url) ? { ticket, messages: [message], can_reply: true } : [ticket] }));
  axios.post.mockResolvedValue({ data: { ticket } });
  axios.patch.mockResolvedValue({ data: {} });
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });

test('raises a deal ticket and opens its persistent support conversation', async () => {
  await act(async () => root.render(<SupportDesk context={{ dealId: 'deal-one', subject: 'Shipment help' }} />));
  await fill(host.querySelector('textarea'), 'Where is my parcel?');
  await submit();
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/support\/tickets$/), expect.objectContaining({ deal_id: 'deal-one', subject: 'Shipment help', message: 'Where is my parcel?', request_id: expect.any(String) }));
  expect(host.textContent).toContain('Where is my parcel?');
  expect(host.querySelector('textarea').value).toBe('');
  await fill(host.querySelector('textarea'), 'Please check the courier');
  await submit();
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/ticket-one\/messages$/), expect.objectContaining({ message: 'Please check the courier' }));
});

test('failed sends retain the draft and retry with the same request id', async () => {
  await act(async () => root.render(<SupportDesk context={{ dealId: 'deal-one', subject: 'Shipment help' }} />));
  await fill(host.querySelector('textarea'), 'Help me');
  axios.post.mockRejectedValueOnce(new Error('offline'));
  await submit();
  expect(host.querySelector('[role=alert]').textContent).toContain('try again');
  expect(host.querySelector('textarea').value).toBe('Help me');
  const first = axios.post.mock.calls[0][1].request_id;
  await submit();
  expect(axios.post.mock.calls[1][1].request_id).toBe(first);
});

test('view-only support admin sees messages without reply or resolve actions', async () => {
  mockUser = { id: 'viewer', role: 'admin', admin_role: 'custom', admin_caps: ['manage_support'], admin_cap_modes: { manage_support: 'view' } };
  axios.get.mockResolvedValue({ data: { ticket, messages: [message], can_reply: false } });
  await act(async () => root.render(<SupportDesk context={{ ticketId: ticket.id }} />));
  expect(host.textContent).toContain('view-only');
  expect(host.querySelector('textarea')).toBeNull();
  expect(host.textContent).not.toContain('Resolve ticket');
});

test('resolved tickets remain readable without a message composer', async () => {
  axios.get.mockImplementation(async (url) => ({ data: url.endsWith('/ticket-one') ? { ticket: { ...ticket, status: 'closed' }, messages: [message], can_reply: false } : [ticket] }));
  await act(async () => root.render(<SupportDesk context={{ ticketId: ticket.id }} />));
  expect(host.textContent).toContain('This ticket is resolved');
  expect(host.querySelector('textarea')).toBeNull();
});

test('support drawer opens from its event, locks scroll and closes with Escape', async () => {
  document.body.style.overflow = 'auto';
  await act(async () => root.render(<SupportChatHost />));
  await act(async () => openSupportTicket({ dealId: 'deal-one', subject: 'Order help' }));
  expect(document.querySelector('[role=dialog]')).not.toBeNull();
  expect(document.body.style.overflow).toBe('hidden');
  await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  expect(document.querySelector('[role=dialog]')).toBeNull();
  expect(document.body.style.overflow).toBe('auto');
});

test('support navigation is only granted to roles with support access', () => {
  expect(visibleAdminTabs({ admin_role: 'ops_regular' }).some((tab) => tab.id === 'support')).toBe(true);
  expect(visibleAdminTabs({ admin_role: 'finance' }).some((tab) => tab.id === 'support')).toBe(false);
  expect(visibleAdminTabs({ admin_role: 'custom', admin_caps: ['manage_support'] }).some((tab) => tab.id === 'support')).toBe(true);
});
