import { act } from 'react';
import { createRoot } from 'react-dom/client';
import CreatorProfileLink from './CreatorProfileLink';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
jest.mock('./CreatorProfileModal', () => ({ CreatorProfileContent: ({ id, onClose }) => <div data-creator-id={id}><button onClick={onClose}>Close profile</button></div> }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('creator name and avatar open the same card without activating the parent row', async () => {
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const parentClick = jest.fn();
  try {
    await act(async () => root.render(<div onClick={parentClick}>
      <CreatorProfileLink creatorId="creator/1"><b>Deepali</b></CreatorProfileLink>
      <CreatorProfileLink creatorId="creator/1" name="Deepali" avatar><img alt="Deepali" src="/avatar.png" /></CreatorProfileLink>
      <CreatorProfileLink creatorId={null}>Unknown creator</CreatorProfileLink>
    </div>));
    const links = host.querySelectorAll('a');
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link.getAttribute('href')).toBe('/dashboard/business/creator/creator%2F1');
      await act(async () => link.click());
      expect(document.querySelector('[role=dialog] [data-creator-id]').getAttribute('data-creator-id')).toBe('creator/1');
      expect(mockNavigate).not.toHaveBeenCalled();
      await act(async () => document.querySelector('[role=dialog] button').click());
      expect(document.querySelector('[role=dialog]')).toBeNull();
    }
    expect(links[1].getAttribute('aria-label')).toBe("View Deepali's profile");
    expect(parentClick).not.toHaveBeenCalled();
  } finally { await act(async () => root.unmount()); host.remove(); }
});
