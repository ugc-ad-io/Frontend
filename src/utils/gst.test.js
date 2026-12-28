import { withGst } from './gst';

test('18% GST is added on top, to the paisa', () => {
  expect(withGst(2500, 18)).toEqual({ gst: 450, total: 2950 });
  expect(withGst('2501', 18)).toEqual({ gst: 450.18, total: 2951.18 });
});

test('no rate from the server means no GST is quoted', () => {
  expect(withGst(2500, undefined)).toEqual({ gst: 0, total: 2500 });
});
