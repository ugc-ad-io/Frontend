import { instagramHandle, instagramError } from './instagram';

test.each([
  '@example.user', 'example.user', 'https://www.instagram.com/Example.User/?igsh=abc',
  'instagram.com/example.user', 'https://instagram.com/example.user/',
])('accepts profile input %s', (input) => {
  expect(instagramHandle(input)).toBe('example.user');
  expect(instagramError(input)).toBe('');
});

test.each([
  '@@user', '@.user', '@user.', '@us..er', `@${'a'.repeat(31)}`,
  `https://instagram.com/${'a'.repeat(31)}`, 'https://instagram.com/p/video',
  'https://instagram.com/reels', 'https://instagram.com/accounts',
  'https://instagram.com/user/extra', 'https://instagram.com.evil.com/user',
  'https://evil.com@instagram.com/user', 'https://example.com/user',
])('rejects malformed or non-profile input %s', (input) => {
  expect(instagramHandle(input)).toBe('');
  expect(instagramError(input)).toBeTruthy();
});

test('empty optional field has no format error', () => {
  expect(instagramHandle('')).toBe('');
  expect(instagramError('')).toBe('');
});
