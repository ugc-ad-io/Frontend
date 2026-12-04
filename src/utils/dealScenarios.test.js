/**
 * The ten deal types, checked against the website's own pricing code.
 *
 * The Post-a-Brief wizards (pages/PostABrief.js and app/screens/brand/PostCampaign.js) keep their
 * money maths inline in the component and do not export it, so this test reads the real source,
 * cuts out the listing-fee function and the "money" block, and runs them. If either block is
 * edited, the numbers below are what must still hold. The same table is asserted against the
 * backend in ugcad-backend/tests/test_deal_scenarios.py (CALC_TABLE).
 *
 * Scenario -> fields (per-asset budget 1000, editing fee 300, 20% platform fee):
 *   1/2  private brief, raw / raw + edit      creators 1, selected_creator set, visibility private
 *   3/4  single creator, raw / raw + edit     creators 1, one row, quantity 1
 *   5/6  multiple creators, raw / raw + edit  creators_wanted 3
 *   7/8  several deliverables                 two rows, quantity 1 each
 *   9/10 quantity of one deliverable          one row, quantity 3
 *  "raw + edit" = edited_required true, edited_by 'ugc' (UGC.ad cuts it). The creator-edit variant
 *  (edited_by 'creator') is also checked below because that is the one that costs editing_fee_per_video.
 */
import fs from 'fs';
import path from 'path';
import { maxCampaignBid } from './bidBudget';
import { campaignStage } from './campaignStage';
import { needsEditSplit, creatorsWanted, slotsLeft, isOpenForBids } from './campaignCreators';

const read = (...p) => fs.readFileSync(path.resolve(__dirname, '..', ...p), 'utf8');
const SOURCES = {
  'pages/PostABrief.js': read('pages', 'PostABrief.js'),
  'app/screens/brand/PostCampaign.js': read('app', 'screens', 'brand', 'PostCampaign.js'),
};

const loadListingFee = (src) => {
  const m = src.match(/function listingFeeFor\([^)]*\) \{[\s\S]*?\n\}/);
  if (!m) throw new Error('listingFeeFor not found - the wizard was refactored; update dealScenarios.test.js');
  // eslint-disable-next-line no-new-func
  return new Function(`${m[0]}; return listingFeeFor;`)();
};

const loadMoney = (src, listingFeeFor) => {
  const m = src.match(/const budget = privateCreatorId[\s\S]*?const totalDebit = [^;]+;/);
  if (!m) throw new Error('money block not found - the wizard was refactored; update dealScenarios.test.js');
  // eslint-disable-next-line no-new-func
  const fn = new Function('form', 'privateCreatorId', 'privateRates', 'COMMISSION_RATE', 'listingFeeFor',
    `${m[0]}; return { budget, creatorsCount, totalDeliverables, totalVideos, editedQuantity, editingRate, editingTotal, totalBudget, commission, listingFee, totalDebit };`);
  return (form, privateCreatorId, privateRates) => fn(form, privateCreatorId, privateRates, 0.2, listingFeeFor);
};

const RAW = { quantity: 1, rawRequired: true, editedRequired: false };
const UGC = { quantity: 1, rawRequired: true, editedRequired: true, editedBy: 'ugc' };
const CREATOR = { quantity: 1, rawRequired: true, editedRequired: true, editedBy: 'creator' };
const withQty = (row, quantity) => ({ ...row, quantity });

// n: [deliverable rows, creators, private?, expected {hold, commission, listing, total}]
const SCENARIOS = {
  1: [[RAW], 1, true, { hold: 1000, commission: 200, listing: 500, total: 1700 }],
  2: [[UGC], 1, true, { hold: 1000, commission: 200, listing: 500, total: 1700 }],
  3: [[RAW], 1, false, { hold: 1000, commission: 200, listing: 500, total: 1700 }],
  4: [[UGC], 1, false, { hold: 1000, commission: 200, listing: 500, total: 1700 }],
  5: [[RAW], 3, false, { hold: 3000, commission: 600, listing: 1500, total: 5100 }],
  6: [[UGC], 3, false, { hold: 3000, commission: 600, listing: 1500, total: 5100 }],
  7: [[RAW, RAW], 1, false, { hold: 2000, commission: 400, listing: 1500, total: 3900 }],
  8: [[UGC, UGC], 1, false, { hold: 2000, commission: 400, listing: 1500, total: 3900 }],
  9: [[withQty(RAW, 3)], 1, false, { hold: 3000, commission: 600, listing: 1500, total: 5100 }],
  10: [[withQty(UGC, 3)], 1, false, { hold: 3000, commission: 600, listing: 1500, total: 5100 }],
};
// Same ten with the CREATOR cutting the edit: editing fee 300 per edited asset is added to the hold.
const CREATOR_EDIT = {
  2: [[CREATOR], 1, true, { hold: 1300, commission: 260, listing: 500, total: 2060 }],
  4: [[CREATOR], 1, false, { hold: 1300, commission: 260, listing: 500, total: 2060 }],
  6: [[CREATOR], 3, false, { hold: 3900, commission: 780, listing: 1500, total: 6180 }],
  8: [[CREATOR, CREATOR], 1, false, { hold: 2600, commission: 520, listing: 1500, total: 4620 }],
  10: [[withQty(CREATOR, 3)], 1, false, { hold: 3900, commission: 780, listing: 1500, total: 6180 }],
};

const formFor = (rows, creators, editingFee = '') => ({
  budgetMode: 'fixed', fixedBudget: '1000', budgetMax: '', creatorsWanted: creators,
  deliverables: rows, editingFee,
});

describe.each(Object.entries(SOURCES))('%s pricing code', (name, src) => {
  const listingFeeFor = loadListingFee(src);
  const money = loadMoney(src, listingFeeFor);

  it.each([
    [1, 1, 500], [1, 2, 1500], [1, 5, 1500], [2, 1, 1500], [3, 3, 1500], [10, 1, 1500], [11, 1, 3000], [20, 4, 3000],
    [0, 1, 500], [undefined, undefined, 500],
  ])('listing fee for %s creator(s) and %s deliverable(s) is %s', (creators, deliverables, fee) => {
    expect(listingFeeFor(creators, deliverables)).toBe(fee);
  });

  it.each(Object.entries(SCENARIOS))('scenario %s: hold, 20%% fee, listing fee and total match the backend table', (n, [rows, creators, isPrivate, want]) => {
    const out = isPrivate
      ? money(formFor(rows, 7), 'creator-1', { raw: 1000, editing: 300 })   // a private brief ignores the creators field
      : money(formFor(rows, creators), null, null);
    expect({ hold: out.totalBudget, commission: out.commission, listing: out.listingFee, total: out.totalDebit }).toEqual(want);
  });

  it.each(Object.entries(CREATOR_EDIT))('scenario %s with the creator cutting the edit: editing fee is held and the fee tier is unchanged', (n, [rows, creators, isPrivate, want]) => {
    const out = isPrivate
      ? money(formFor(rows, creators), 'creator-1', { raw: 1000, editing: 300 })
      : money(formFor(rows, creators, '300'), null, null);
    expect({ hold: out.totalBudget, commission: out.commission, listing: out.listingFee, total: out.totalDebit }).toEqual(want);
  });

  it('UGC.ad-edited rows never add an editing fee, even when one is typed in', () => {
    const out = money(formFor([UGC], 1, '300'), null, null);
    expect(out.editedQuantity).toBe(0);
    expect(out.totalBudget).toBe(1000);
  });

  it('mixed rows: only the creator-edited rows carry the editing fee', () => {
    const out = money(formFor([RAW, UGC, withQty(CREATOR, 2)], 2, '300'), null, null);
    expect(out.totalDeliverables).toBe(4);
    expect(out.editedQuantity).toBe(2);
    expect(out.totalBudget).toBe((1000 * 4 + 300 * 2) * 2);
  });

  it('a row with quantity 0 or blank still counts as one asset (same as the backend)', () => {
    const out = money(formFor([{ ...RAW, quantity: 0 }, { ...RAW, quantity: '' }], 1), null, null);
    expect(out.totalDeliverables).toBe(2);
  });
});

describe('bid ceiling shown to the creator vs the backend rule', () => {
  // backend: bid total <= budget_max x quantity + editing_fee x creator-edited assets; the form asks per video
  const brief = (rows, extra = {}) => ({ budget_max: 1000, editing_fee_per_video: 300, deliverable_items: rows, ...extra });
  it('raw / ugc-edit briefs: the per-video ceiling is the budget itself', () => {
    expect(maxCampaignBid(brief([{ quantity: 3, edited_required: true, edited_by: 'ugc' }]))).toBe(1000);
    expect(maxCampaignBid(brief([{ quantity: 1 }, { quantity: 1 }]))).toBe(1000);
  });
  it('creator-edit brief: ceiling = budget + editing fee (per video)', () => {
    expect(maxCampaignBid(brief([{ quantity: 3, edited_required: true, edited_by: 'creator' }]))).toBe(1300);
  });
  it('mixed brief: ceiling x quantity equals the backend total', () => {
    const rows = [{ quantity: 1 }, { quantity: 2, edited_required: true, edited_by: 'creator' }];
    expect(maxCampaignBid(brief(rows)) * 3).toBeCloseTo(1000 * 3 + 300 * 2, 6);
  });
  it('split bid is quoted only when the CREATOR edits', () => {
    expect(needsEditSplit(brief([{ quantity: 1, edited_required: true, edited_by: 'ugc' }]))).toBe(false);
    expect(needsEditSplit(brief([{ quantity: 1, edited_required: true }]))).toBe(true);
  });
});

describe('creator slots and campaign stage helpers', () => {
  it('multiple creators: open for bids until every slot is filled, never when private', () => {
    const c = { status: 'active', creators_wanted: 3, selected_creators: ['a', 'b'] };
    expect(creatorsWanted(c)).toBe(3);
    expect(slotsLeft(c)).toBe(1);
    expect(isOpenForBids(c)).toBe(true);
    expect(isOpenForBids({ ...c, selected_creators: ['a', 'b', 'c'] })).toBe(false);
    expect(isOpenForBids({ ...c, visibility: 'private' })).toBe(false);
  });
  it('legacy campaign (no creators_wanted) is one slot', () => {
    expect(creatorsWanted({})).toBe(1);
    expect(slotsLeft({ selected_creator: 'a' })).toBe(0);
  });
  it('stage bar follows the backend campaign status for every deal type', () => {
    const hired = { selected_creators: ['a'], requires_shipment: false };
    expect(campaignStage({ ...hired, status: 'in_progress' }).label).toBe('Filming');       // creator filming / UGC.ad editing
    expect(campaignStage({ ...hired, status: 'work_submitted' }).label).toBe('Review');     // raw or edited cut waiting for the brand
    expect(campaignStage({ ...hired, status: 'completed' }).label).toBe('Done');
    expect(campaignStage({ status: 'active', bids: [{}] }).label).toBe('Bids');
  });
});

describe('KNOWN BUGS pinned (see TESTER_REPORT.md) - these assert today\'s behaviour; flip them when fixed', () => {
  const walk = (dir, out = []) => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, out);
      else if (/\.(js|jsx)$/.test(e.name) && !/\.test\.js$/.test(e.name)) out.push(p);
    });
    return out;
  };
  const files = walk(path.resolve(__dirname, '..'));

  it('BUG: no website file sends deliverable_index, so every upload lands in slot 0 (quantity > 1 / several deliverables cannot be delivered)', () => {
    const senders = files.filter((f) => /deliverable_?[iI]ndex/.test(fs.readFileSync(f, 'utf8')));
    expect(senders).toEqual([]);
  });

  it('BUG: the brand Work Review approves per ROW and the backend returns one row per creator, so only the newest slot is reachable', () => {
    const review = read('pages', 'BrandWorkReview.js');
    expect(review).toMatch(/business\/work-review/);
    expect(review).toMatch(/deals\/\$\{id\}\/approve/);
  });
});
