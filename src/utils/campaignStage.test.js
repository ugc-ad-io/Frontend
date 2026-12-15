import { campaignStage, campaignPill, campaignRequiresShipment, STAGE_LABELS } from './campaignStage';

const hiredCreator = [{ id: 'cr1' }];

describe('campaignStage', () => {
  it('marks a hiring hold while preserving the hired creator work stage', () => {
    const c = { status: 'in_progress', selected_creator: 'cr1', hiring_on_hold: true };
    expect(campaignStage(c).label).toBe('Filming');
    expect(campaignPill(c).text).toBe('On hold (hiring)');
  });
  it('uses the shared progress facts on list and detail and gives moderation precedence', () => {
    const c = { status: 'in_progress', selected_creator: 'cr1', requires_shipment: true, progress_stage: 4 };
    expect(campaignStage(c).label).toBe('Review');
    expect(campaignStage(c, false)).toEqual(campaignStage(c, true));
    expect(campaignPill({ ...c, status: 'paused' }).text).toBe('On hold');
    expect(campaignStage({ ...c, status: 'pending_approval' }).label).toBe('Brief');
    expect(campaignPill({ status: 'awaiting_brand_confirmation' }).text).toBe('Script ready');
    expect(campaignStage({ status: 'awaiting_brand_confirmation' }).label).toBe('Brief');
  });
  it('a physical product keeps all six steps, and waits on "Shipped" until tracking exists', () => {
    const c = { status: 'in_progress', requires_shipment: true, selected_creators: hiredCreator };
    const waiting = campaignStage(c, false);
    expect(waiting.labels).toEqual(STAGE_LABELS);
    expect(waiting.label).toBe('Shipped');
    expect(waiting.step).toBe(3);
    expect(waiting.total).toBe(6);
    expect(campaignPill(c, false).text).toBe('Awaiting shipment');
    expect(campaignStage(c, true).label).toBe('Filming');
  });

  it('digital products omit shipping from their timeline', () => {
    const c = { status: 'in_progress', requires_shipment: false, selected_creators: hiredCreator };
    const s = campaignStage(c);
    expect(s.labels).toEqual(['Brief', 'Bids', 'Filming', 'Review', 'Done']);
    expect(s.label).toBe('Filming');
    expect(s.step).toBe(3);
    expect(s.total).toBe(5);
    expect(s.shownIdx).toBe(2);
    expect(campaignPill(c).text).toBe('In progress');
  });

  it('review and done use the shortened nonphysical timeline', () => {
    expect(campaignStage({ status: 'work_submitted' }).label).toBe('Review');
    expect(campaignStage({ status: 'work_submitted' }).step).toBe(4);
    expect(campaignStage({ status: 'completed' }).label).toBe('Done');
    expect(campaignStage({ status: 'completed' }).step).toBe(5);
  });

  it('bids and brief stay the same for both kinds of campaign', () => {
    expect(campaignStage({ status: 'active', bids: [{}] }).label).toBe('Bids');
    expect(campaignStage({ status: 'draft' }).label).toBe('Brief');
  });
});


it.each(['digital', 'service', 'other', ' Digital '])('ignores stale shipping flags for %s products', (product_type) => {
  const campaign = { product_type, requires_shipment: true, shipment_required: true, shipment_option: 'yes', selected_creator: 'creator', status: 'in_progress', progress_stage: 2 };
  expect(campaignRequiresShipment(campaign)).toBe(false);
  expect(campaignStage(campaign).labels).not.toContain('Shipped');
  expect(campaignStage(campaign).label).toBe('Filming');
  expect(campaignPill(campaign).text).toBe('In progress');
  expect(campaignStage({ ...campaign, status: 'draft' }).labels).not.toContain('Shipped');
});
