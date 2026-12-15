import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { toast } from 'sonner';
import AppShippingLabel from './AppShippingLabel';
import { downloadNative } from '../utils/nativeBridge';

jest.mock('../utils/nativeBridge', () => ({ isShell: () => true, downloadNative: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn() } }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test.each([true, false])('shell label download preserves the screen and reports failure (success=%s)', async (ok) => {
  downloadNative.mockResolvedValueOnce({ ok });
  toast.error.mockClear();
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    await act(async () => root.render(<AppShippingLabel shipment={{ status: 'awaiting_pickup', label_url: '/uploads/label.pdf' }} resolveUrl={url => `https://app.ugcad.io${url}`} />));
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    await act(async () => host.querySelector('a').dispatchEvent(click));
    expect(click.defaultPrevented).toBe(true);
    expect(downloadNative).toHaveBeenLastCalledWith('https://app.ugcad.io/uploads/label.pdf', 'shipping-label');
    expect(toast.error).toHaveBeenCalledTimes(ok ? 0 : 1);
    expect(host.querySelector('a').textContent).toBe('Download & print label');
  } finally {
    await act(async () => root.unmount());
  }
});
