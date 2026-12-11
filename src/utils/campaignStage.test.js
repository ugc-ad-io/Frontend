import { campaignStage, campaignPill, STAGE_LABELS } from './campaignStage';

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

  it('digital products share the same six steps and pass shipping automatically', () => {
    const c = { status: 'in_progress', requires_shipment: false, selected_creators: hiredCreator };
    const s = campaignStage(c);
    expect(s.labels).toEqual(STAGE_LABELS);
    expect(s.label).toBe('Filming');
    expect(s.step).toBe(4);
    expect(s.total).toBe(6);
    expect(s.shownIdx).toBe(3);
    expect(campaignPill(c).text).toBe('In progress');
  });

  it('review and done land on the same positions for digital and physical briefs', () => {
    expect(campaignStage({ status: 'work_submitted' }).label).toBe('Review');
    expect(campaignStage({ status: 'work_submitted' }).step).toBe(5);
    expect(campaignStage({ status: 'completed' }).label).toBe('Done');
    expect(campaignStage({ status: 'completed' }).step).toBe(6);
  });

  it('bids and brief stay the same for both kinds of campaign', () => {
    expect(campaignStage({ status: 'active', bids: [{}] }).label).toBe('Bids');
    expect(campaignStage({ status: 'draft' }).label).toBe('Brief');
  });
});
