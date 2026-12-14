import { legalNameError, panError, birthDateError } from './kycValidation';

test.each(['123', 'Name123', '....', 'Name@x'])('rejects invalid legal name %s', name => {
  expect(legalNameError(name)).toBeTruthy();
});
test('accepts names in different scripts', () => {
  expect(legalNameError('Shrishti Agnihotri')).toBe('');
  expect(legalNameError('श्रृष्टि')).toBe('');
});
test('checks individual PAN structure and rejects placeholder serial', () => {
  expect(panError('ABCPD1234F')).toBe('');
  expect(panError('ABCDE1234F')).toBeTruthy();
  expect(panError('ABCPD0000F')).toBeTruthy();
});
test.each(['1792-02-14', '2024-02-30', '2030-01-01', '2015-01-01', '1990-01-01junk'])('rejects invalid birth date %s', value => {
  expect(birthDateError(value, new Date(2026, 11, 14))).toBeTruthy();
});
test('accepts an adult birth date', () => {
  expect(birthDateError('1998-02-14', new Date(2026, 11, 14))).toBe('');
});
