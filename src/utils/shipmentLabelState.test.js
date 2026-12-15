import { shipmentLabelState } from './shipmentLabelState';

test.each(['awaiting_pickup_address', 'awaiting_creator_address', 'awaiting_delivery_address'])(
  'a stale label cannot be downloaded while %s', status => {
    const state = shipmentLabelState({ status, label_url: '/old-label.pdf' });
    expect(state.addressPending).toBe(true);
    expect(state.canDownload).toBe(false);
    expect(state.label).toMatch(/address/);
    expect(state.guidance).toMatch(/address/);
  },
);

test('missing creator address also blocks a premature label on a requested shipment', () => {
  expect(shipmentLabelState({ status: 'requested', awaiting_creator_address: true, label_url: '/label.pdf' }).canDownload).toBe(false);
});

test.each(['requested', 'awaiting_dispatch', 'awaiting_pickup', 'label_generated'])(
  'label ready before pickup is printable and explained for %s', status => {
    const state = shipmentLabelState({ status, label_url: '/label.pdf' });
    expect(state.canDownload).toBe(true);
    expect(state.label).toBe('Label ready - awaiting courier pickup');
    expect(state.guidance).toMatch(/attach it to your package/);
    expect(shipmentLabelState({ status }).awaitingLabel).toBe(true);
  },
);

test('moving and cancelled shipments retain their actual status', () => {
  expect(shipmentLabelState({ status: 'in_transit', label_url: '/label.pdf' }).label).toBe('In transit');
  expect(shipmentLabelState({ status: 'cancelled', label_url: '/label.pdf' }).canDownload).toBe(false);
});
