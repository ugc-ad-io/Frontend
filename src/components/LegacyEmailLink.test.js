import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
jest.mock('react-router-dom', () => jest.requireActual('../../node_modules/react-router/dist/development/index.js'));
global.TextEncoder = require('util').TextEncoder;
global.TextDecoder = require('util').TextDecoder;
const { MemoryRouter, Routes, Route, useLocation } = require('react-router-dom');
const LegacyEmailLink = require('./LegacyEmailLink').default;

function Destination() {
  const { pathname, search, hash } = useLocation();
  return <div>{pathname + search + hash}</div>;
}

test.each([
  ['/deals?campaign=c&creator=u#delivery', '/my-deals?campaign=c&creator=u#delivery'],
  ['/chat?conv=u', '/messages?conv=u'],
  ['/dashboard/business/campaigns/c/shortlist', '/dashboard/business/campaign/c'],
  ['/admin/campaigns/c', '/dashboard/admin/campaigns'],
  ['/unknown-page', 'Page not found'],
])('opening an emailed URL directly: %s', async (url, expected) => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    await act(async () => root.render(
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/my-deals" element={<Destination />} />
          <Route path="/messages" element={<Destination />} />
          <Route path="/dashboard/business/campaign/:id" element={<Destination />} />
          <Route path="/dashboard/admin/campaigns" element={<Destination />} />
          <Route path="*" element={<LegacyEmailLink>Page not found</LegacyEmailLink>} />
        </Routes>
      </MemoryRouter>
    ));
    expect(container.textContent).toBe(expected);
  } finally {
    await act(async () => root.unmount());
  }
});
