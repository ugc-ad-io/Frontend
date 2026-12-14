import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import BrandCampaigns from './BrandCampaigns';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../App', () => ({ useAuth: () => ({ user: { id: 'brand' } }) }));
jest.mock('../lib/liveUpdates', () => ({ useLiveEffect: require('react').useEffect }));
jest.mock('../components/BrandTopNavLayout', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/BrandPageHead', () => ({ children }) => <div>{children}</div>);
jest.mock('../components/BriefOverlay', () => () => null);
jest.mock('./PostABrief', () => () => null);
jest.mock('../components/CreatorProfileLink', () => ({ children }) => <span>{children}</span>);
jest.mock('../components/CreatorVerifiedBadge', () => () => null);
jest.mock('react-router-dom', () => ({
  useNavigate: () => jest.fn(),
  useSearchParams: () => {
    const [params, setParams] = require('react').useState(new URLSearchParams('status=progress&q=Serum'));
    return [params, setParams];
  },
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('filters combine with search and status, clear independently, and show an empty result', async () => {
  axios.get.mockResolvedValue({ data: [
    { id: 'one', business_id: 'brand', title: 'Serum reel', status: 'in_progress', product_category: 'Beauty', video_format: 'Reel', selected_creators: ['creator'] },
    { id: 'two', business_id: 'brand', title: 'Serum demo', status: 'in_progress', product_category: 'Health', video_format: 'Demo', bids: [] },
    { id: 'three', business_id: 'brand', title: 'Other campaign', status: 'draft', product_category: 'Beauty' },
  ] });
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const change = async (label, value) => {
    const select = [...document.querySelectorAll('.bcf-panel label')].find(el => el.textContent.startsWith(label)).querySelector('select');
    await act(async () => { select.value = value; select.dispatchEvent(new Event('change', { bubbles: true })); });
  };
  try {
    await act(async () => root.render(<BrandCampaigns />));
    await act(async () => host.querySelector('.bcf-trigger').click());
    expect(document.querySelector('[aria-label="Campaign filters"]')).not.toBeNull();
    await change('Category', 'Beauty');
    expect(host.textContent).toContain('Serum reel');
    expect(host.textContent).not.toContain('Serum demo');
    await change('Video format', 'Demo');
    expect(host.textContent).toContain('No campaigns match these filters.');
    expect(host.querySelector('.bcf-count').textContent).toBe('2');
    await act(async () => document.querySelector('.bcf-clear').click());
    expect(host.textContent).toContain('Serum reel');
    expect(host.textContent).toContain('Serum demo');
    expect(host.textContent).not.toContain('Other campaign');
    expect(host.querySelector('input').value).toBe('Serum');
    await change('Creator', 'unassigned');
    expect(host.textContent).not.toContain('Serum reel');
    expect(host.textContent).toContain('Serum demo');
    await act(async () => document.querySelector('.bcf-close').click());
    expect(document.querySelector('.bcf-panel')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
