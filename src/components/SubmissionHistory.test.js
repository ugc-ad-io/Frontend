import { act } from 'react';
import { createRoot } from 'react-dom/client';
import axios from 'axios';
import SubmissionHistory from './SubmissionHistory';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function setup() {
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const render = async dealId => act(async () => root.render(<SubmissionHistory key={dealId} dealId={dealId} />));
  await render('campaign~creator1');
  return { host, render, open: () => act(async () => host.querySelector('.submission-history-toggle').click()),
    done: async () => { await act(async () => root.unmount()); host.remove(); } };
}
beforeEach(() => jest.clearAllMocks());

test('opens earlier raw and edited revisions using server-provided previews, without review mutations', async () => {
  axios.get.mockResolvedValue({ data: { content_submission: { versions: [
    { id: 'v1', version: 1, stage: 'raw', video_url: '/preview-v1.mp4', original_url: '/private-original.mp4', status: 'superseded', submitted_at: '2026-12-12T10:00:00Z' },
    { id: 'v2', version: 2, stage: 'raw', video_url: '/preview-v2.mp4', status: 'revision_requested', submitted_at: '2026-12-13T10:00:00Z' },
    { id: 'v3', version: 3, stage: 'edited', video_url: '/preview-v3.mp4', status: 'submitted', submitted_at: '2026-12-14T10:00:00Z' },
  ] } } });
  const { host, open, done } = await setup();
  try {
    expect(axios.get).not.toHaveBeenCalled();
    await open();
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/deals/campaign~creator1/detail'));
    const rows = [...host.querySelectorAll('li')];
    expect(rows.map(row => row.querySelector('strong').textContent)).toEqual(['Version 3 · Edited', 'Version 2 · Raw', 'Version 1 · Raw']);
    expect(rows[2].textContent).toContain('superseded');
    await act(async () => rows[2].querySelector('button').click());
    expect(host.querySelector('video').getAttribute('src')).toContain('/preview-v1.mp4');
    expect(host.innerHTML).not.toContain('/private-original.mp4');
    expect(host.querySelector('.submission-history-watermark')).toBeTruthy();
    expect([...host.querySelectorAll('button')].some(el => /approve|request revision/i.test(el.textContent))).toBe(false);
    expect(axios.post).not.toHaveBeenCalled();
  } finally { await done(); }
});

test('failed history can be retried and is not presented as no submissions', async () => {
  axios.get.mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ data: { content_submission: { versions: [] } } });
  const { host, open, done } = await setup();
  try {
    await open();
    expect(host.querySelector('[role="alert"]')).toBeTruthy();
    expect(host.textContent).not.toContain('No previous submissions');
    await act(async () => host.querySelector('[role="alert"] button').click());
    expect(host.textContent).toContain('No previous submissions');
  } finally { await done(); }
});

test('switching creators does not show the other creator’s versions', async () => {
  axios.get.mockResolvedValueOnce({ data: { content_submission: { versions: [{ id: 'one', version: 1, video_url: '/creator1.mp4' }] } } })
    .mockResolvedValueOnce({ data: { content_submission: { versions: [{ id: 'two', version: 2, video_url: '/creator2.mp4' }] } } });
  const { host, open, render, done } = await setup();
  try {
    await open();
    await render('campaign~creator2');
    expect(host.querySelector('li')).toBeNull();
    await open();
    expect(host.textContent).toContain('Version 2');
    expect(host.textContent).not.toContain('Version 1');
    expect(axios.get.mock.calls[1][0]).toContain('/deals/campaign~creator2/detail');
  } finally { await done(); }
});
