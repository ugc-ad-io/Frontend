import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { toast } from 'sonner';
import useBidShortlist from './useBidShortlist';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function Shortlist({ campaign, onSaved }) {
  const [ids, toggle] = useBidShortlist(campaign, onSaved);
  return <button aria-pressed={ids.has('bid')} onClick={() => toggle('bid')}>Shortlist</button>;
}

function Dashboard() {
  const [campaigns, setCampaigns] = useState([
    { id: 'one', shortlisted_bid_ids: [] },
    { id: 'two', shortlisted_bid_ids: [] },
  ]);
  const [page, setPage] = useState('one');
  return <>
    {['one', 'two', 'away'].map(id => <button key={id} data-page={id} onClick={() => setPage(id)}>{id}</button>)}
    {page !== 'away' && <Shortlist key={page} campaign={campaigns.find(c => c.id === page)}
      onSaved={(campaignId, ids) => setCampaigns(previous => previous.map(c => (
        c.id === campaignId ? { ...c, shortlisted_bid_ids: ids } : c
      )))}
    />}
  </>;
}

test('saved shortlist survives leaving the page, campaign switches, and removal without a refetch', async () => {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  // A real POST does not mutate the campaign object passed into the hook.
  axios.post.mockResolvedValue({ data: { shortlisted: true, bid_id: 'bid' } });
  const go = page => act(async () => host.querySelector(`[data-page="${page}"]`).click());
  const star = () => host.querySelector('[aria-pressed]');
  try {
    await act(async () => root.render(<Dashboard />));
    await act(async () => star().click());
    expect(axios.post).toHaveBeenLastCalledWith(expect.stringContaining('/campaigns/one/bids/bid/shortlist'), { shortlisted: true });
    await go('away');
    await go('one');
    expect(star().getAttribute('aria-pressed')).toBe('true');
    await go('two');
    expect(star().getAttribute('aria-pressed')).toBe('false');
    await go('one');
    expect(star().getAttribute('aria-pressed')).toBe('true');
    await act(async () => star().click());
    expect(axios.post).toHaveBeenLastCalledWith(expect.stringContaining('/campaigns/one/bids/bid/shortlist'), { shortlisted: false });
    await go('away');
    await go('one');
    expect(star().getAttribute('aria-pressed')).toBe('false');
    axios.post.mockRejectedValueOnce(new Error('offline'));
    await act(async () => star().click());
    await go('away');
    await go('one');
    expect(star().getAttribute('aria-pressed')).toBe('false');
  } finally { await act(async () => root.unmount()); host.remove(); }
});

test('saves accepted bids per campaign, survives switching, and rolls back failed writes', async () => {
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  const campaign = { id: 'one', status: 'completed', shortlisted_bid_ids: [] };
  axios.post.mockImplementation(async (url, body) => {
    expect(url).toContain('/campaigns/one/bids/bid/shortlist');
    campaign.shortlisted_bid_ids = body.shortlisted ? ['bid'] : [];
  });
  try {
    await act(async () => root.render(<Shortlist campaign={campaign} />));
    await act(async () => host.querySelector('button').click());
    expect(host.querySelector('button').getAttribute('aria-pressed')).toBe('true');
    await act(async () => root.render(<Shortlist campaign={{ id: 'two' }} />));
    expect(host.querySelector('button').getAttribute('aria-pressed')).toBe('false');
    await act(async () => root.render(<Shortlist campaign={campaign} />));
    expect(host.querySelector('button').getAttribute('aria-pressed')).toBe('true');
    axios.post.mockRejectedValueOnce(new Error('offline'));
    await act(async () => host.querySelector('button').click());
    expect(host.querySelector('button').getAttribute('aria-pressed')).toBe('true');
    expect(toast.error).toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); host.remove(); }
});
