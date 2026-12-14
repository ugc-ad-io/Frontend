import { bidDetailsError } from './bidValidation';

test.each([0, 15, '300000000000000000000', '1.5', '1e1', '', -1])('rejects invalid delivery %s', days => {
  expect(bidDetailsError(days, 'My application')).toMatch(/1 to 14/);
});
test('accepts boundaries and limits proposal length', () => {
  expect(bidDetailsError(1, 'Hello')).toBe('');
  expect(bidDetailsError(14, 'x'.repeat(1000))).toBe('');
  expect(bidDetailsError(3, 'x'.repeat(1001))).toMatch(/1,000/);
  expect(bidDetailsError(3, '  ')).toBeTruthy();
});
