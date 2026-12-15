// Revision responses are retained as history after resubmission. The newest work
// status decides whether the creator is still working on that request.
export function brandRevisionStatus(revision = {}, workStatus, dealState = '') {
  const status = String(workStatus || '').toLowerCase();
  const state = String(dealState || '').toLowerCase();
  const reviewing = ['submitted', 'pending_review'].includes(status)
    || (!status && /content submitted|awaiting review/.test(state));
  const approved = ['approved', 'awaiting_edit', 'awaiting_edited'].includes(status)
    || (!status && /approved|paid/.test(state));
  if (reviewing) return {
    active: false, title: 'Previous revision request', cls: 'ok',
    text: 'Revised content submitted. Awaiting your review.',
  };
  if (approved) return {
    active: false, title: 'Previous revision request', cls: 'ok',
    text: status === 'awaiting_edit' ? 'Raw revision approved. UGC.ad is editing the video.'
      : status === 'awaiting_edited' ? 'Raw revision approved. Waiting for the edited video.'
        : 'Revised content approved.',
  };
  const responses = {
    accepted: { cls: 'ok', text: 'Creator accepted the revision and is reworking the content.' },
    scope_creep: { cls: 'bad', text: 'Creator says these changes go beyond the brief. Nothing is disputed yet - reply in the deal chat below to agree what is in scope.' },
    partial_dispute: { cls: 'bad', text: 'Creator accepted some changes and pushed back on the rest. Nothing is disputed yet - reply in the deal chat below to settle the remaining items.' },
  };
  return { active: true, title: 'Revision requested', ...(responses[revision.creator_response]
    || { cls: 'wait', text: 'Waiting for the creator to respond to this revision request.' }) };
}
