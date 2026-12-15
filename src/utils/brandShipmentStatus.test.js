import { brandShipmentStatus } from './brandShipmentStatus';

test.each([
  [{ courier_status: 'requested' }, 'Awaiting label'],
  [{ status: 'awaiting_dispatch' }, 'Awaiting label'],
  [{ courier_status: 'awaiting_pickup', tracking_id: 'TEST123' }, 'Awaiting label'],
  [{ tracking_number: 'TEST123' }, 'Awaiting label'],
  [{ courier_status: 'label_generated', label_url: '/label.pdf' }, 'Label ready - awaiting courier pickup'],
])('submitted shipment shows label progress, never Add shipment details: %j', (shipment, label) => {
  const state = brandShipmentStatus(shipment);
  expect(state.submitted).toBe(true);
  expect(state.shipped).toBe(false);
  expect(state.label).toBe(label);
  expect(state.action).toBe('View shipment');
});

test('address-only record still needs shipment details', () => {
  expect(brandShipmentStatus({ courier_status: 'awaiting_pickup_address' })).toMatchObject({ submitted: false, action: 'Add shipment details' });
});

test('courier movement and receipt retain their proper states', () => {
  expect(brandShipmentStatus({ status: 'in_transit' })).toMatchObject({ shipped: true, label: 'In transit' });
  expect(brandShipmentStatus({}, { received_at: '2026-12-15' })).toMatchObject({ delivered: true, label: 'Delivered' });
});
