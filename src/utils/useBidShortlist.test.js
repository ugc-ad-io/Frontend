import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { toast } from 'sonner';
import useBidShortlist from './useBidShortlist';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function Shortlist({ campaign }) {
  const [ids, toggle] = useBidShortlist(campaign);
  return <button aria-pressed={ids.has('bid')} onClick={() => toggle('bid')}>Shortlist</button>;
}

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
