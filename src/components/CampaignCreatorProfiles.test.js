import { act } from 'react';
import { createRoot } from 'react-dom/client';
import CampaignCreatorProfiles from './CampaignCreatorProfiles';

jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let host, root;
beforeEach(() => {
  jest.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  jest.useRealTimers();
});

const campaign = {
  selected_creators: ['1', '2', '3', '4', '5'],
  bids: [5, 4, 3, 2, 1].map(id => ({ creator_id: String(id), creator_name: `Person ${id}`, creator_photo: `/uploads/${id}.jpg` })),
};
const names = () => [...host.querySelectorAll('.campaign-creator-profiles__person a')].map(link => link.getAttribute('aria-label').replace(/^View /, '').replace(/'s profile$/, ''));

test('rotates through every creator with at most three matching profile links and photos', async () => {
  await act(async () => root.render(<CampaignCreatorProfiles campaign={campaign} />));
  expect(names()).toEqual(['Person 1', 'Person 2', 'Person 3']);
  expect(host.textContent).not.toContain('Person');
  expect(host.querySelector('.creator-verified')).toBeNull();
  for (const person of host.querySelectorAll('.campaign-creator-profiles__person')) {
    const id = person.querySelector('a').getAttribute('href').split('/').pop();
    expect(person.querySelector('img').src).toContain(`/uploads/${id}.jpg`);
    expect([...person.querySelectorAll('a')].every(link => link.href.endsWith(`/creator/${id}`))).toBe(true);
  }
  await act(async () => jest.advanceTimersByTime(4000));
  expect(names()).toEqual(['Person 4', 'Person 5', 'Person 1']);
  await act(async () => host.querySelector('button').click());
  await act(async () => jest.advanceTimersByTime(8000));
  expect(names()).toEqual(['Person 4', 'Person 5', 'Person 1']);
  await act(async () => host.querySelector('button').click());
  await act(async () => jest.advanceTimersByTime(4000));
  expect(names()).toEqual(['Person 2', 'Person 3', 'Person 4']);
});

test('keeps focused links stable and resets when the hired creators change', async () => {
  await act(async () => root.render(<CampaignCreatorProfiles campaign={campaign} />));
  await act(async () => host.querySelector('a').focus());
  await act(async () => jest.advanceTimersByTime(8000));
  expect(names()).toEqual(['Person 1', 'Person 2', 'Person 3']);
  await act(async () => host.querySelector('a').blur());
  await act(async () => jest.advanceTimersByTime(4000));
  expect(names()[0]).toBe('Person 4');
  await act(async () => root.render(<CampaignCreatorProfiles campaign={{ ...campaign, selected_creators: ['2', '3'] }} />));
  expect(names()).toEqual(['Person 2', 'Person 3']);
  expect(host.querySelector('button')).toBeNull();
  await act(async () => jest.advanceTimersByTime(8000));
  expect(names()).toEqual(['Person 2', 'Person 3']);
});

test('supports a legacy selection and a missing bid without linking another creator photo', async () => {
  await act(async () => root.render(<CampaignCreatorProfiles campaign={{ selected_creator: 'missing', bids: campaign.bids }} />));
  expect(names()).toEqual(['Creator']);
  expect(host.querySelector('a').href).toContain('/creator/missing');
  expect(host.querySelector('img')).toBeNull();
});
