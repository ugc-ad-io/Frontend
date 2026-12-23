import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { orderCreators } from './creatorOrder';
import CreatorVerifiedBadge from '../components/CreatorVerifiedBadge';

// Oldest first, as the API used to return them.
const list = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, ugcad_approved: i % 3 === 0 }));

test('first 4 are UGCad preferred creators, the rest are not in signup order', () => {
  const out = orderCreators(list, 12345);
  expect(out).toHaveLength(30);
  expect(out.slice(0, 4).every((c) => c.ugcad_approved)).toBe(true);
  expect(out.slice(4).map((c) => c.id)).not.toEqual(list.filter((c) => !out.slice(0, 4).includes(c)).map((c) => c.id));
  expect(new Set(out.map((c) => c.id)).size).toBe(30);
});

test('order is stable for one seed, differs between seeds, and survives input order changes', () => {
  const ids = (l) => l.map((c) => c.id).join();
  expect(ids(orderCreators(list, 1))).toBe(ids(orderCreators(list, 1)));
  expect(ids(orderCreators(list, 1))).toBe(ids(orderCreators([...list].reverse(), 1)));
  expect(ids(orderCreators(list, 1))).not.toBe(ids(orderCreators(list, 2)));
});

test('with fewer than 4 preferred creators it just puts them first', () => {
  const few = [{ id: 'a' }, { id: 'b', ugcad_approved: true }, { id: 'c' }];
  expect(orderCreators(few, 7)[0].id).toBe('b');
});

const render = async (creator) => {
  const host = document.createElement('div');
  const root = createRoot(host);
  await act(async () => root.render(<CreatorVerifiedBadge creator={creator} />));
  return host;
};

test('badge shows Super active / Active after Verified, and nothing for old activity', async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  expect((await render({ kyc_verified: true, activity_tag: 'super_active' })).textContent).toBe(' VerifiedSuper active');
  expect((await render({ activity_tag: 'active' })).textContent).toBe('Active');
  expect((await render({ kyc_verified: true, activity_tag: '' })).textContent).toBe(' Verified');
  expect((await render({ activity_tag: '' })).textContent).toBe('');
});
