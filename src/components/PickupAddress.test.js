import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import PickupAddress from './PickupAddress';
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
const address = { full_name: 'Brand', phone: '9876543210', line1: 'Warehouse', city: 'Mumbai', state: 'MH', pincode: '400001' };
let host, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  jest.clearAllMocks();
});
afterEach(async () => { await act(async () => root.unmount()); host.remove(); });
test('saved pickup is selected without a confirmation step or address POST', async () => {
  axios.get.mockResolvedValue({ data: { address } });
  const onChange = jest.fn();
  await act(async () => root.render(<PickupAddress campaignId="brief" creatorId="second" onChange={onChange} />));
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining(address));
  expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/shipping/address'), { params: { campaign_id: 'brief', creator_id: 'second' } });
  expect(host.textContent).toContain('Change address');
  expect(host.textContent).not.toContain('Confirm');
  expect(axios.post).not.toHaveBeenCalled();
  await act(async () => host.querySelector('button').click());
  const phone = host.querySelectorAll('input')[1];
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(phone, '123');
    phone.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(onChange).toHaveBeenLastCalledWith(null);
});
test('company address is prefilled but requires brand confirmation', async () => {
  axios.get.mockResolvedValue({ data: { address: { line1: 'Incomplete' }, account_address: address } });
  const onChange = jest.fn();
  await act(async () => root.render(<PickupAddress campaignId="brief" onChange={onChange} />));
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(host.querySelectorAll('input')).toHaveLength(7);
  expect(host.querySelectorAll('input')[0].value).toBe(address.full_name);
  await act(async () => host.querySelector('button').click());
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining(address));
});
test('no address opens the fields and keeps shipping unavailable', async () => {
  axios.get.mockResolvedValue({ data: {} });
  const onChange = jest.fn();
  await act(async () => root.render(<PickupAddress campaignId="brief" onChange={onChange} />));
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(host.querySelectorAll('input')).toHaveLength(7);
});
test('a leading 0 in the phone box does not cut off the last digit', async () => {
  axios.get.mockResolvedValue({ data: { account_address: { ...address, phone: '+91 98765 43210' } } });
  const onChange = jest.fn();
  await act(async () => root.render(<PickupAddress campaignId="brief" onChange={onChange} />));
  const phone = host.querySelectorAll('input')[1];
  expect(phone.value).toBe('9876543210');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(phone, '08815791234');
    phone.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(phone.value).toBe('8815791234');
});
test('an old saved number starting with 0 is not reused; the brand must fix it', async () => {
  axios.get.mockResolvedValue({ data: { address: { ...address, phone: '0940687953' }, account_address: { ...address, phone: '0940687953' } } });
  const onChange = jest.fn();
  await act(async () => root.render(<PickupAddress campaignId="brief" onChange={onChange} />));
  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(host.querySelectorAll('input')).toHaveLength(7);
  expect(host.textContent).not.toContain('Done');
});
