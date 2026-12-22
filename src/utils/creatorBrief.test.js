import { creatorBriefText } from './creatorBrief';
import { briefGroups } from '../app/screens/creator/orderLogic';
import uniqueBriefSections from './uniqueBriefSections';

const brief = 'Product: Serum\nBudget: fixed Rs. 1222\nCommission: platform 20%, total wallet debit Rs. 5899\n(Rs. 1222 per raw video x 3 videos, editing Rs. 0)\nTimeline: delivery by 2026-12-24\nMust include: product visible';

test('creator briefs omit accounting and wrapped values, preserving requirements and timeline', () => {
  const visible = creatorBriefText(brief);
  expect(visible).toBe('Product: Serum\nTimeline: delivery by 2026-12-24\nMust include: product visible');
  expect(JSON.stringify(briefGroups(brief))).not.toMatch(/1222|5899|Commission|Budget/);
  expect(JSON.stringify(briefGroups(brief))).toContain('2026-12-24');
});

test('plain briefs and empty values remain usable', () => {
  expect(creatorBriefText('Show the product naturally.')).toBe('Show the product naturally.');
  expect(creatorBriefText(null)).toBe('');
});

test('legacy deal sections discard accounting-only sections and retain the timeline', () => {
  expect(uniqueBriefSections([
    { title: 'Timeline & Budget', content: 'Budget: 5000\nCommission: platform 20%' },
    { title: 'Timeline & Budget', content: 'Timeline: delivery 2026-12-24\nBudget: 5000' },
  ])).toEqual([{ title: 'Timeline', content: 'Timeline: delivery 2026-12-24' }]);
});
