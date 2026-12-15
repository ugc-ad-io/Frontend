import { brandRevisionStatus } from './brandRevisionStatus';

const revision = { creator_response: 'accepted', latest_feedback: 'Fix the opening', new_deadline_at: '2026-12-16T10:00:00Z' };

test.each(['submitted', 'pending_review'])('a new %s video supersedes the old accepted response', status => {
  expect(brandRevisionStatus(revision, status, 'Revision Requested')).toEqual({
    active: false, title: 'Previous revision request', cls: 'ok', text: 'Revised content submitted. Awaiting your review.',
  });
});

test('requesting another revision reactivates the response and deadline panel', () => {
  expect(brandRevisionStatus(revision, 'revision_requested').active).toBe(true);
  expect(brandRevisionStatus(revision, 'revision_requested').text).toContain('reworking');
  expect(brandRevisionStatus({}, 'revision_requested').text).toContain('Waiting for the creator');
});

test.each(['approved', 'awaiting_edit', 'awaiting_edited'])('approved revision (%s) is not described as reworking', status => {
  const result = brandRevisionStatus(revision, status);
  expect(result.active).toBe(false);
  expect(result.text).not.toContain('reworking');
  expect(result.text).toMatch(/approved/i);
});

test('a retained dispute response is history once revised work is submitted', () => {
  expect(brandRevisionStatus({ creator_response: 'scope_creep' }, 'pending_review').cls).toBe('ok');
  expect(brandRevisionStatus({ creator_response: 'scope_creep' }, 'revision_requested').cls).toBe('bad');
});
