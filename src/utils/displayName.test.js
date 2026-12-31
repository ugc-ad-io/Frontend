import { displayName } from './displayName';

test.each(['Zoya', 'Zoya92'])('random placeholder %s is never shown as the name', (nickname) => {
  expect(displayName({ nickname, email: 'monika27soni@x.test' })).toBe('Monika');
});
