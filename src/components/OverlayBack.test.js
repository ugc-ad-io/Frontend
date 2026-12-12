import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import OverlayBack from './OverlayBack';

let mockLocation;
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useLocation: () => mockLocation, useNavigate: () => mockNavigate }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let host, root, overlay;
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 40)); });
beforeEach(async () => {
  mockNavigate.mockClear();
  mockLocation = { pathname: '/dashboard/admin/sales', search: '', state: null };
  window.history.replaceState({}, '', '/dashboard/admin/sales');
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  await act(async () => root.render(<OverlayBack />));
  overlay = document.createElement('div'); overlay.className = 'am-detail'; document.body.append(overlay);
  await settle();
  expect(mockNavigate).toHaveBeenCalledWith(expect.objectContaining({ search: '' }), expect.objectContaining({ state: { amOverlay: 1 } }));
  mockNavigate.mockClear();
});
afterEach(async () => { await act(async () => root.unmount()); overlay.remove(); host.remove(); });

test('choosing a section from an overlay does not undo query navigation', async () => {
  window.history.pushState({}, '', '/dashboard/admin/sales?tab=brands');
  mockLocation = { pathname: '/dashboard/admin/sales', search: '?tab=brands', state: null };
  await act(async () => { overlay.remove(); root.render(<OverlayBack />); });
  await settle();
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('menu cleanup preserves a new URL before the router has rendered it', async () => {
  mockLocation = { pathname: '/dashboard/admin/sales', search: '', state: { amOverlay: 1 } };
  await act(async () => root.render(<OverlayBack />));
  window.history.pushState({}, '', '/dashboard/admin/sales?tab=brands');
  overlay.remove(); await settle();
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('closing an overlay on the same URL removes its history entry', async () => {
  mockLocation = { pathname: '/dashboard/admin/sales', search: '', state: { amOverlay: 1 } };
  await act(async () => root.render(<OverlayBack />));
  overlay.remove(); await settle();
  expect(mockNavigate).toHaveBeenCalledWith(-1);
});
