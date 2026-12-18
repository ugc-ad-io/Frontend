import { indianPhone, normalisePhone, phoneValid, typedPhone } from './inputValidators';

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

test('no phone box accepts a 0 at the start', () => {
  for (const dial of ['+91', '+1', '+44', '+61', '+971']) expect(normalisePhone('0', dial)).toBe('');
  expect(typedPhone('0')).toBe('');
  expect(normalisePhone('07911123456', '+44')).toBe('7911123456');
  expect(normalisePhone('+61 0412345678', '+61')).toBe('412345678');
  expect(normalisePhone('+91 08815791234', '+91')).toBe('8815791234');
  expect(typedPhone('+1 555 010 9999')).toBe('+1 555 010 9999');
});

test('a saved number that lost its last digit to a 0 is not valid', () => {
  expect(phoneValid('0940687953', '+91')).toBe(false);
  expect(phoneValid('98765 43210', '+91')).toBe(true);
  expect(phoneValid('501234567', '+971')).toBe(true);
});
