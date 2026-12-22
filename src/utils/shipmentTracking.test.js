import { getShipmentTrackingUrl, shipmentDeliveryText, isShipmentDelivered } from './shipmentTracking';

const format = value => `Date: ${value}`;
test('in-transit shipments show the courier ETA and an honest fallback when unavailable', () => {
  expect(shipmentDeliveryText({ courier_status: 'in_transit', expected_delivery_at: '2026-12-23' }, false, format)).toBe('Date: 2026-12-23');
  expect(shipmentDeliveryText({ courier_status: 'in_transit' }, false, format)).toBe('Awaiting courier update');
});
test('delivered shipments show the delivery date instead of an obsolete ETA', () => {
  const shipment = { courier_status: 'delivered', expected_delivery_at: '2026-12-23', delivered_at: '2026-12-22' };
  expect(isShipmentDelivered(shipment)).toBe(true);
  expect(shipmentDeliveryText(shipment, false, format)).toBe('Date: 2026-12-22');
  expect(shipmentDeliveryText({ ...shipment, delivered_at: null }, false, format)).toBe('Delivered');
  expect(shipmentDeliveryText({}, true, format)).toBe('Delivered');
});
test('tracking uses a valid courier link or the Delhivery waybill', () => {
  expect(getShipmentTrackingUrl({ courier_name: 'Delhivery', tracking_id: '123' })).toContain('waybill=123');
  expect(getShipmentTrackingUrl({ tracking_url: 'javascript:alert(1)' })).toBe('');
});
