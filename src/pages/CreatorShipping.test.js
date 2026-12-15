import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { ShippingBlock } from './MyDealsPage';
import { ReceiptSheet } from '../app/screens/creator/OrderSheets';

jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'creator', role: 'creator' } }) }));
jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn(), useLocation: () => ({ pathname: '/my-deals', search: '' }), useSearchParams: () => [new URLSearchParams(), jest.fn()] }));
jest.mock('../components/ShippingDetailsCard', () => require('react').forwardRef(() => <div>Address</div>));
jest.mock('../app/shell/BottomSheet', () => ({ children, footer }) => <div>{children}{footer}</div>);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test.each([false, true])('unboxing upload follows shipment permission on website and app: %s', async canMark => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const deal = { deal_id: 'one', campaign: { id: 'one', product_type: 'physical', booking_status: 'accepted' }, can_mark_received: canMark,
    shipment: { courier_status: canMark ? 'shipped' : 'ready_to_ship' }, receipt: {} };
  try {
    await act(async () => root.render(<ShippingBlock deal={deal} />));
    expect(host.querySelector('#unboxing-upload').disabled).toBe(!canMark);
    expect(host.querySelector('.cui-r-drop').disabled).toBe(!canMark);
    await act(async () => root.render(<ReceiptSheet open deal={deal} />));
    expect(host.querySelector('[data-testid="pick-unboxing"]').disabled).toBe(!canMark);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});


test.each([
  { private_offer: { pending: true } },
  { current_state: 'Awaiting Creator Response' },
  { current_state: 'Awaiting Brand Response' },
  { can_use_shipping: false },
  { campaign: { product_type: 'physical', booking_status: 'declined' } },
])('product and saved address are hidden before acceptance: %j', async extra => {
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<ShippingBlock deal={{ campaign: { product_type: 'physical' }, ...extra }} />));
    expect(host.textContent).toBe('');
    expect(host.querySelector('button')).toBeNull();
  } finally { await act(async () => root.unmount()); }
});
