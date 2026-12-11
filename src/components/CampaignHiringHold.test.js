import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import { toast } from 'sonner';
import CampaignHiringHold from './CampaignHiringHold';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const base = { id: 'c', status: 'active', creators_wanted: 3, selected_creators: ['hired'] };
function Brief({ initial = base }) {
  const [campaign, setCampaign] = useState(initial);
  return <CampaignHiringHold campaign={campaign} onChanged={setCampaign} />;
}

async function mount(ui) {
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(ui));
  return { host, close: async () => { await act(async () => root.unmount()); host.remove(); } };
}

test('a live brief with hired creators can hold and resume recruitment', async () => {
  axios.post.mockImplementation(async (url, body) => ({ data: { hiring_on_hold: body.on_hold } }));
  const { host, close } = await mount(<Brief />);
  try {
    expect(host.querySelector('button').textContent).toBe('Hold brief');
    await act(async () => host.querySelector('button').click());
    expect(axios.post).toHaveBeenLastCalledWith(expect.stringContaining('/campaigns/c/hiring-hold'), { on_hold: true });
    expect(host.querySelector('button').textContent).toBe('Resume hiring');
    expect(host.textContent).toContain('Hired creators can keep working');
    await act(async () => host.querySelector('button').click());
    expect(axios.post).toHaveBeenLastCalledWith(expect.stringContaining('/campaigns/c/hiring-hold'), { on_hold: false });
    expect(host.querySelector('button').textContent).toBe('Hold brief');
    axios.post.mockRejectedValueOnce(new Error('offline'));
    await act(async () => host.querySelector('button').click());
    expect(host.querySelector('button').textContent).toBe('Hold brief');
    expect(toast.error).toHaveBeenCalled();
  } finally { await close(); }
});

test.each(['draft', 'pending_approval', 'paused', 'banned', 'completed'])('brand hold controls do not override %s state', async status => {
  const { host, close } = await mount(<Brief initial={{ ...base, status }} />);
  try { expect(host.querySelector('button')).toBeNull(); } finally { await close(); }
});
