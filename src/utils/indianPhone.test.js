import { indianPhone } from './inputValidators';

const type = (text) => [...text].reduce((box, key) => indianPhone(box + key), '');

test.each([
  ['8815791234', '8815791234'], ['08815791234', '8815791234'], ['+918815791234', '8815791234'],
  ['00918815791234', '8815791234'], ['+91 08815791234', '8815791234'], ['9123456789', '9123456789'], ['09123456789', '9123456789'],
  ['9101234567', '9101234567'], ['+919101234567', '9101234567'],
])('%s keeps every digit, typed or pasted', (input, expected) => {
  expect(type(input)).toBe(expected);
  expect(indianPhone(input)).toBe(expected);
});

test('extra and missing digits', () => {
  expect(type('88157912345')).toBe('8815791234');   // an 11th digit is ignored
  expect(type('91234567890')).toHaveLength(11);     // ambiguous: left visible, not silently changed
  expect(indianPhone(undefined)).toBe('');
});
