import normalizeBrief from './normalizeBrief';
import { filterBriefs } from './briefFilters';

const rows = [
  normalizeBrief({ id: 'beauty', title: 'A serum', product_category: 'Beauty', budget_min: 3000, delivery_days: 2 }),
  normalizeBrief({ id: 'fashion', title: 'Clothes', product_category: 'Fashion', budget_max: 6000, delivery_days: 8 }),
  normalizeBrief({ id: 'unknown', title: 'No date', product_category: 'Beauty', budget_max: 1000 }),
];
test('category reads the product category without relying on the title or tags', () => {
  expect(filterBriefs(rows, { category: 'Beauty' }).map(b => b.id)).toEqual(['beauty', 'unknown']);
});
test('explicit deadline excludes unknown dates and composes with category and pay', () => {
  expect(filterBriefs(rows, { category: 'Beauty', budget: '2000-5000', deadline: '3' }).map(b => b.id)).toEqual(['beauty']);
  expect(filterBriefs(rows, { deadline: '7+' }).map(b => b.id)).toEqual(['fashion']);
  expect(filterBriefs(rows)).toHaveLength(3);
});
