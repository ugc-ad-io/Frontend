import { bidDetailsError, clipWords, wordCount } from './bidValidation';

test.each([0, 8, 15, '300000000000000000000', '1.5', '1e1', '', -1])('rejects invalid delivery %s', days => {
  expect(bidDetailsError(days, 'My application')).toMatch(/1 to 7/);
});
test('accepts boundaries and limits proposal length', () => {
  expect(bidDetailsError(1, 'Hello')).toBe('');
  expect(bidDetailsError(7, 'x'.repeat(1000))).toBe('');
  expect(bidDetailsError(3, 'x'.repeat(1001))).toMatch(/1,000/);
  expect(bidDetailsError(3, '  ')).toBeTruthy();
  expect(bidDetailsError(3, 'a '.repeat(151))).toMatch(/150 words/);
});
test('counts and clips words', () => {
  expect(wordCount('  hi  there\nyou ')).toBe(3);
  expect(clipWords('a b c d', 2)).toBe('a b');
  expect(clipWords('a b ', 2)).toBe('a b ');
  expect(wordCount(clipWords('w '.repeat(200)))).toBe(150);
});
