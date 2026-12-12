import { STATES, CITIES_BY_STATE, DISTRICTS_BY_STATE } from './indianLocations';
import { CITIES_BY_STATE as appCities } from '../app/screens/creator/profileOptions';

test('web and app share district choices for all 36 states and union territories', () => {
  expect(STATES).toHaveLength(36);
  expect(new Set(STATES).size).toBe(36);
  expect(Object.keys(DISTRICTS_BY_STATE).sort()).toEqual([...STATES].sort());
  expect(appCities).toBe(CITIES_BY_STATE);
  for (const state of STATES) {
    const options = CITIES_BY_STATE[state];
    expect(options.length).toBeGreaterThan(0);
    expect(new Set(options).size).toBe(options.length);
    expect(options).toEqual(expect.arrayContaining(DISTRICTS_BY_STATE[state]));
  }
});

test('includes all 55 Madhya Pradesh districts and keeps familiar city names', () => {
  expect(DISTRICTS_BY_STATE['Madhya Pradesh']).toHaveLength(55);
  expect(CITIES_BY_STATE['Madhya Pradesh']).toEqual(expect.arrayContaining([
    'Bhopal', 'Indore', 'Mauganj', 'Maihar', 'Pandhurna', 'Niwari', 'Narmadapuram', 'Singrauli',
  ]));
  expect(CITIES_BY_STATE.Haryana).toContain('Jhajjar');
  expect(CITIES_BY_STATE.Kerala).toContain('Kochi');
  expect(CITIES_BY_STATE['Uttar Pradesh']).toContain('Noida');
});
