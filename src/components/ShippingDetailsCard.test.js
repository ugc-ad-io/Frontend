import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import ShippingDetailsCard from './ShippingDetailsCard';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
const address = { full_name: 'Brand Team', phone: '9876543210', line1: '10 Main Road', city: 'Mumbai', state: 'Maharashtra', pincode: '400001', country: 'India' };
const pending = { my_role: 'brand', requires_shipment: true, address, account_missing: [], brand_confirmed: false, creator_confirmed: false };
let host, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  jest.clearAllMocks();
  axios.get.mockResolvedValue({ data: pending });
  axios.post.mockResolvedValue({ data: { both_ready: false } });
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
const render = async (props = {}) => act(async () => root.render(<ShippingDetailsCard campaignId="brief" creatorId="second" {...props} />));
const click = async (label) => act(async () => Array.from(host.querySelectorAll('button')).find(b => b.textContent === label).click());

test('a booked label is not shown as dispatched before courier pickup', async () => {
  axios.get.mockResolvedValue({ data: { ...pending, brand_confirmed: true, creator_confirmed: true, both_ready: true, address_locked: true, shipment_status: 'awaiting_pickup' } });
  await render();
  expect(host.textContent).toContain('Addresses confirmed');
  expect(host.textContent).not.toContain('Dispatched');
  expect(host.textContent).not.toContain('Change address');
});

test.each([
  ['awaiting_pickup', "you'll get tracking here"],
  ['in_transit', 'shipped and is on its way'],
  ['delivered', 'has been delivered'],
])('the note follows the shipment: %s', async (shipment_status, text) => {
  axios.get.mockResolvedValue({ data: { ...pending, my_role: 'creator', brand_confirmed: true, creator_confirmed: true, both_ready: true, address_locked: true, shipment_status } });
  await render();
  expect(host.querySelector('.sdc-note').textContent).toContain(text);
  if (shipment_status !== 'awaiting_pickup') expect(host.textContent).not.toContain("you'll get tracking here");
});

test('second creator offers saved pickup and confirms the selected creator only', async () => {
  await render();
  expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/shipping/address'), { params: { campaign_id: 'brief', creator_id: 'second' } });
  expect(host.textContent).toContain('10 Main Road');
  expect(host.textContent).toContain('Change address');
  await click('Confirm pickup address');
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/shipping/address'), expect.objectContaining({ campaign_id: 'brief', creator_id: 'second', line1: address.line1 }));
});

test('a deal refresh updates the shipping note without reopening the address card', async () => {
  axios.get.mockResolvedValue({ data: { ...pending, my_role: 'creator', brand_confirmed: true, creator_confirmed: true, both_ready: true, shipment_status: 'awaiting_pickup' } });
  await render();
  expect(host.textContent).toContain("you'll get tracking here");
  await render({ shipmentStatus: 'in_transit' });
  expect(host.textContent).toContain('shipped and is on its way');
  expect(host.textContent).not.toContain("you'll get tracking here");
  await render({ shipmentStatus: 'delivered' });
  expect(host.textContent).toContain('has been delivered');
  expect(axios.get).toHaveBeenCalledTimes(1);
});

test('shipping review requires confirmation again and changing an address revokes readiness', async () => {
  axios.get.mockResolvedValue({ data: { ...pending, brand_confirmed: true } });
  const onConfirmationChange = jest.fn();
  await render({ confirmAgain: true, onConfirmationChange });
  expect(onConfirmationChange).toHaveBeenLastCalledWith(null);
  await click('Confirm pickup address');
  expect(onConfirmationChange).toHaveBeenLastCalledWith(address);
  await click('Change address');
  expect(onConfirmationChange).toHaveBeenLastCalledWith(null);
  expect(host.querySelectorAll('input').length).toBeGreaterThan(0);
});

test('switching creators resets confirmation and displays the next address choice', async () => {
  axios.get.mockResolvedValueOnce({ data: { ...pending, brand_confirmed: true } });
  const onConfirmationChange = jest.fn();
  await render({ creatorId: 'first', onConfirmationChange });
  expect(host.textContent).toContain('You confirmed');
  await render({ creatorId: 'second', onConfirmationChange });
  expect(host.textContent).toContain('Confirm pickup address');
  expect(host.textContent).toContain('You pending');
  expect(onConfirmationChange).toHaveBeenLastCalledWith(null);
});

test('creator still confirms delivery without showing brand pickup address', async () => {
  axios.get.mockResolvedValue({ data: { ...pending, my_role: 'creator' } });
  await render();
  expect(host.textContent).toContain('Confirm delivery address');
  expect(host.textContent).toContain('The brand never sees your address.');
});
