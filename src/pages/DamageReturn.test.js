import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { ShippingBlock } from './MyDealsPage';
import { ReceiptSheet } from '../app/screens/creator/OrderSheets';
import BrandReturnPanel from '../components/BrandReturnPanel';

jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator' } }) }));
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(() => Promise.resolve({ data: {} })) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useLocation: () => ({ pathname: '/my-deals', search: '' }), useSearchParams: () => [new URLSearchParams(), jest.fn()] }));
jest.mock('../components/ShippingDetailsCard', () => require('react').forwardRef(() => <div>Address</div>));
jest.mock('../app/shell/BottomSheet', () => ({ children, footer }) => <div>{children}{footer}</div>);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mount = async (node) => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(node));
  return { host, root, done: async () => { await act(async () => root.unmount()); host.remove(); } };
};
const byText = (host, text) => [...host.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const type = async (el, value) => {
  const set = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set;
  await act(async () => { set.call(el, value); el.dispatchEvent(new Event('input', { bubbles: true })); });
};
const click = (el) => act(async () => { el.click(); });

const delivered = { deal_id: 'd1', campaign: { id: 'c', product_type: 'physical', booking_status: 'accepted' }, can_mark_received: true, can_report_damage: true,
  shipment: { courier_status: 'delivered' }, receipt: {} };

beforeEach(() => axios.post.mockClear());

test('web: the unboxing upload explains the video is needed for later steps and disputes', async () => {
  const { host, done } = await mount(<ShippingBlock deal={delivered} />);
  expect(host.textContent).toMatch(/Upload this video to continue.*dispute.*proof/);
  await done();
});

test('web: a damage report cannot be sent without a video', async () => {
  const { host, done } = await mount(<ShippingBlock deal={delivered} onReportDamage={jest.fn()} />);
  await click(byText(host, 'Report a problem with the product'));
  expect(byText(host, 'Report problem').disabled).toBe(true);
  expect(host.querySelector('#damage-upload')).not.toBeNull();
  await done();
  const withVideo = await mount(<ShippingBlock deal={delivered} damageVideoUrl="/uploads/d.mp4" onReportDamage={jest.fn()} />);
  await click(byText(withVideo.host, 'Report a problem with the product'));
  expect(byText(withVideo.host, 'Report problem').disabled).toBe(false);
  await withVideo.done();
});

test('app: the damage choice needs a video before it can be sent', async () => {
  const onReport = jest.fn();
  const none = await mount(<ReceiptSheet open initial="bad" deal={delivered} brandName="B" onReport={onReport} />);
  expect(byText(none.host, 'Report this problem').disabled).toBe(true);
  expect(none.host.querySelector('[data-testid="pick-damage"]')).not.toBeNull();
  await none.done();
  const ok = await mount(<ReceiptSheet open initial="bad" deal={delivered} brandName="B" damageUrl="/uploads/d.mp4" onReport={onReport} />);
  expect(byText(ok.host, 'Report this problem').disabled).toBe(false);
  await ok.done();
});

test('app: the unboxing choice carries the same proof line', async () => {
  const { host, done } = await mount(<ReceiptSheet open deal={delivered} brandName="B" />);
  expect(host.textContent).toMatch(/dispute.*proof/);
  await done();
});

test('creator ships a requested return with courier and tracking', async () => {
  const deal = { ...delivered, current_state: 'Damaged/Wrong Product Reported',
    action_cards: [{ type: 'damage_report', status: 'open' }, { type: 'return_request', status: 'requested', message: 'Pack it well' }] };
  const { host, done } = await mount(<ShippingBlock deal={deal} onActionCard={jest.fn()} onRefresh={jest.fn()} />);
  expect(host.textContent).toContain('Pack it well');
  const ship = byText(host, 'Mark as shipped back');
  expect(ship.disabled).toBe(true);
  await type(host.querySelector('[aria-label="Return courier name"]'), 'Delhivery');
  await type(host.querySelector('[aria-label="Return tracking ID"]'), 'T123');
  await click(byText(host, 'Mark as shipped back'));
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/deals\/d1\/return\/ship$/), { courier_name: 'Delhivery', tracking_id: 'T123' });
  await done();
});

test('brand: request return after a damage report, confirm it once shipped back', async () => {
  const damage = { type: 'damage_report', status: 'open', message: 'Broken', attachment_urls: ['/uploads/d.mp4'] };
  const asked = await mount(<BrandReturnPanel deal={{ deal_id: 'd1', action_cards: [damage] }} />);
  await click(byText(asked.host, 'Request return'));
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/deals\/d1\/return\/request$/), { message: '' });
  await asked.done();
  const shipped = await mount(<BrandReturnPanel app deal={{ deal_id: 'd1', action_cards: [damage, { type: 'return_request', status: 'shipped', courier_name: 'Delhivery', tracking_id: 'T1' }] }} />);
  expect(byText(shipped.host, 'Request return')).toBeUndefined();
  await click(byText(shipped.host, 'Mark return received'));
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/deals\/d1\/return\/received$/), {});
  await shipped.done();
});

test('brand chooses replacement or refund once the return arrived', async () => {
  const damage = { type: 'damage_report', status: 'open', message: 'Broken', attachment_urls: [] };
  const arrived = { type: 'return_request', status: 'received', courier_name: 'D', tracking_id: 'T' };
  const deal = { deal_id: 'd1', action_cards: [damage, arrived] };
  const a = await mount(<BrandReturnPanel deal={deal} />);
  expect(byText(a.host, 'Request return')).toBeUndefined();
  await click(byText(a.host, 'Send a replacement'));
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/deals\/d1\/return\/resolve$/), { outcome: 'replace' });
  await a.done();
  const b = await mount(<BrandReturnPanel app deal={deal} />);
  await click(byText(b.host, 'Cancel and ask for a refund'));
  expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/deals\/d1\/return\/resolve$/), { outcome: 'refund' });
  await b.done();
});

test('a return with a chosen outcome is finished and shows nothing', async () => {
  const deal = { deal_id: 'd1', action_cards: [{ type: 'return_request', status: 'received', resolution: 'replace' }] };
  const { host, done } = await mount(<BrandReturnPanel deal={deal} />);
  expect(host.textContent).toBe('');
  await done();
});

test('brand panel stays hidden when there is no damage report or return', async () => {
  const { host, done } = await mount(<BrandReturnPanel deal={{ deal_id: 'd1', action_cards: [] }} />);
  expect(host.textContent).toBe('');
  await done();
});
