import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import PrivateBriefResponse from './PrivateBriefResponse';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root;
const onDone = jest.fn();
const card = { id: 'invite', sender_id: 'brand', recipient_id: 'creator', status: 'open', fields: { budget: 2000 } };
const deal = { campaign: { id: 'campaign' }, private_offer: { pending: true, party: 'creator', card } };
beforeEach(() => {
  jest.clearAllMocks();
  axios.post.mockResolvedValue({ data: {} });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); });
const render = (d = deal) => act(() => root.render(<PrivateBriefResponse deal={d} userId="creator" onDone={onDone} />));
const click = async (label) => act(async () => {
  [...host.querySelectorAll('button')].find((b) => b.textContent === label).click();
});

test('offers all three responses and accepts the linked invitation', async () => {
  render();
  expect([...host.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Accept', 'Counter', 'Decline']);
  await click('Accept');
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/chat/action-cards/invite/respond'), { action: 'accept' });
  expect(onDone).toHaveBeenCalled();
});
test('pending creator counter shows waiting without response buttons', () => {
  render({ ...deal, private_offer: { pending: true, party: 'brand', card: { ...card, sender_id: 'creator', recipient_id: 'brand' } } });
  expect(host.textContent).toContain('Waiting for the brand');
  expect(host.querySelector('button')).toBeNull();
});
test('counter form starts with original budget and asks for delivery terms', async () => {
  render();
  await click('Counter');
  expect(host.querySelector('input[type="number"]').value).toBe('2000');
  expect(host.querySelector('input[type="date"]').required).toBe(true);
  expect(host.textContent).toContain('Send counteroffer');
  expect(axios.post).not.toHaveBeenCalled();
});
test('decline requires a reason before sending', async () => {
  render();
  await click('Decline');
  expect(host.querySelector('select').required).toBe(true);
  expect(host.textContent).toContain('Confirm decline');
});
test('counter submission creates a linked offer before marking the invitation countered', async () => {
  render();
  await click('Counter');
  await act(async () => host.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(axios.post.mock.calls[0]).toEqual([expect.stringContaining('/chat/action-cards'), expect.objectContaining({
    recipient_id: 'brand', type: 'counter_offer', deal_id: 'campaign',
    fields: expect.objectContaining({ modified_price: 2000 }),
  })]);
  expect(axios.post.mock.calls[1]).toEqual([expect.stringContaining('/invite/respond'), { action: 'counter' }]);
});
test('accepted terms hide the response panel', () => {
  render({ ...deal, private_offer: {} });
  expect(host.textContent).toBe('');
});
