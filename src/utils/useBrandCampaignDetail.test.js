import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import useBrandCampaignDetail from './useBrandCampaignDetail';
import { publishLiveUpdate } from '../lib/liveUpdates';

jest.mock('axios', () => ({ get: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
function Probe({ id = 'one', requested = null, viewer = 'brand' }) {
  const state = useBrandCampaignDetail(id, requested, viewer);
  return <div>
    <span data-testid="loading">{String(state.loading)}</span>
    <h1>{state.campaign?.title}</h1>
    <span data-testid="creators">{state.creators.map(c => c.nickname).join(',')}</span>
    <span data-testid="deals">{state.deals.map(d => d.deal_id).join(',')}</span>
    <span data-testid="active">{state.activeCreatorId}</span>
    <button onClick={() => state.setActiveCreatorId('first')}>First creator</button>
  </div>;
}
async function mount(props) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(<Probe {...props} />));
  return { host, render: props => act(async () => root.render(<Probe {...props} />)),
    close: async () => { await act(async () => root.unmount()); host.remove(); } };
}
const value = (host, id) => host.querySelector(`[data-testid="${id}"]`).textContent;
beforeEach(() => jest.resetAllMocks());

test('campaign renders before deals and profiles; profiles hydrate independently without resetting the chosen creator', async () => {
  const campaign = deferred(), deals = deferred(), first = deferred(), second = deferred();
  axios.get.mockImplementation(url => (url.includes('/campaigns/') ? campaign.promise
    : url.includes('/deals/business') ? deals.promise : url.endsWith('/first') ? first.promise : second.promise));
  const { host, close } = await mount({ requested: 'second' });
  try {
    expect(value(host, 'loading')).toBe('true');
    await act(async () => campaign.resolve({ data: { id: 'one', title: 'Glow Serum', selected_creators: ['first', 'second'] } }));
    expect(host.querySelector('h1').textContent).toBe('Glow Serum');
    expect(value(host, 'loading')).toBe('false');
    expect(value(host, 'active')).toBe('second');
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/deals/business?campaign_id=one'));
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/profile/first'));
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/profile/second'));
    await act(async () => host.querySelector('button').click());
    await act(async () => second.resolve({ data: { nickname: 'Deshna' } }));
    expect(value(host, 'creators')).toContain('Deshna');
    expect(value(host, 'active')).toBe('first');
    await act(async () => first.resolve({ data: { nickname: 'Arushi' } }));
    await act(async () => deals.resolve({ data: [{ campaign: { id: 'one' }, deal_id: 'own' }, { campaign: { id: 'other' }, deal_id: 'other' }] }));
    expect(value(host, 'deals')).toBe('own');
  } finally { await close(); }
});

test('late profile and deal responses cannot overwrite a different campaign', async () => {
  const profile = deferred(), deals = deferred();
  axios.get.mockImplementation(url => url.includes('/campaigns/') ? Promise.resolve({ data: {
    id: url.endsWith('/one') ? 'one' : 'two', title: url.endsWith('/one') ? 'First campaign' : 'Next campaign',
    selected_creators: url.endsWith('/one') ? ['first'] : [],
  } }) : url.includes('/profile/') ? profile.promise : deals.promise);
  const { host, render, close } = await mount({});
  try {
    await render({ id: 'two' });
    await act(async () => {
      profile.resolve({ data: { nickname: 'Old creator' } });
      deals.resolve({ data: [{ campaign: { id: 'one' }, deal_id: 'old' }] });
    });
    expect(host.querySelector('h1').textContent).toBe('Next campaign');
    expect(value(host, 'creators')).toBe('');
    expect(value(host, 'deals')).toBe('');
  } finally { await close(); }
});

test('live refresh retains the loaded screen and changing creator does not refetch the campaign', async () => {
  const refresh = deferred();
  axios.get.mockResolvedValueOnce({ data: { id: 'one', title: 'Campaign' } }).mockImplementation(() => refresh.promise);
  const { host, render, close } = await mount({});
  try {
    await render({ requested: 'first' });
    expect(axios.get).toHaveBeenCalledTimes(1);
    await act(async () => publishLiveUpdate());
    expect(host.querySelector('h1').textContent).toBe('Campaign');
    expect(value(host, 'loading')).toBe('false');
    await act(async () => refresh.resolve({ data: { id: 'one', title: 'Updated campaign' } }));
    expect(host.querySelector('h1').textContent).toBe('Updated campaign');
  } finally { await close(); }
});
