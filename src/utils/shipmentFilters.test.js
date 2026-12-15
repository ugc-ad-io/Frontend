import { shipmentStartDate, shipmentDateKey, filterShipmentRows, shipmentWorkMatches } from './shipmentFilters';

test('work filters distinguish outstanding dispatch, in transit and completed delivery', () => {
  expect(['pending', 'transit', 'delivered'].filter(status => shipmentWorkMatches(status, 'todo'))).toEqual(['pending']);
  expect(['pending', 'transit', 'delivered'].filter(status => shipmentWorkMatches(status, 'done'))).toEqual(['delivered']);
  expect(['pending', 'transit', 'delivered'].every(status => shipmentWorkMatches(status))).toBe(true);
});

const rows = [
  { c: { id: 'a', title: 'Shoes' }, name: 'Meet', date: '2026-12-12T12:00:00Z', shipment: { courier: 'Delhivery', tracking_number: 'ABC123' } },
  { c: { id: 'b', title: 'Skincare' }, name: 'Deshna', date: '2026-12-14T12:00:00Z' },
  { c: { id: 'a', title: 'Shoes' }, name: 'Vinayaka' },
];
const accessors = { nameOf: (r) => r.name, shipmentOf: (r) => r.shipment, dateOf: (r) => r.date };

test('combines search, campaign and inclusive date range filters', () => {
  expect(filterShipmentRows(rows, { query: 'abc123', campaign: 'a', from: '2026-12-12', to: '2026-12-12' }, accessors)).toEqual([rows[0]]);
  expect(filterShipmentRows(rows, { query: ' DESHNA ' }, accessors)).toEqual([rows[1]]);
  expect(filterShipmentRows(rows, { campaign: 'b', query: 'Shoes' }, accessors)).toEqual([]);
  expect(filterShipmentRows(rows, { from: '2026-12-13' }, accessors)).toEqual([rows[1]]);
});

test('sorts by actual date and keeps unknown dates last in either direction', () => {
  expect(filterShipmentRows(rows, {}, accessors)).toEqual([rows[1], rows[0], rows[2]]);
  expect(filterShipmentRows(rows, { sort: 'oldest' }, accessors)).toEqual(rows);
  expect(shipmentDateKey('invalid')).toBe('');
});

test('uses per-creator hire dates and never borrows the first hire date for another creator', () => {
  const campaign = { creator_started_at: { b: '2026-12-14' }, work_started_at: '2026-12-01' };
  expect(shipmentStartDate(campaign, 'b', null, 2)).toBe('2026-12-14');
  expect(shipmentStartDate(campaign, 'a', null, 2)).toBeNull();
  expect(shipmentStartDate(campaign, 'a', { requested_at: '2026-12-13' }, 2)).toBe('2026-12-13');
  expect(shipmentStartDate(campaign, 'a', null, 1)).toBe('2026-12-01');
});
