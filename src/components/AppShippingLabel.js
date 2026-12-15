import { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { toast } from 'sonner';
import { isShell, downloadNative } from '../utils/nativeBridge';
import './AppShippingLabel.css';

export const isPreparingShipment = (shipment) => ['pending', 'requested', 'awaiting_pickup', 'label_generated'].includes(String(shipment?.status || '').toLowerCase());
export const isAwaitingLabel = (shipment) => isPreparingShipment(shipment) && !shipment?.label_url;
export const packingSteps = (shipment) => [
  isAwaitingLabel(shipment)
    ? 'The admin will generate your shipping label. Please wait until it is available here.'
    : 'Your shipping label is ready. Download and print it using the button above.',
  'Paste the printed shipping label securely on the outside of the product package, with the barcode clearly visible.',
  'Keep the labelled package ready for courier pickup. Tracking updates will appear here as the courier scans it.',
];

export default function AppShippingLabel({ shipment, resolveUrl }) {
  const [opening, setOpening] = useState(false);
  const openLabel = async (event) => {
    if (!isShell()) return;
    event.preventDefault();
    if (opening) return;
    setOpening(true);
    try {
      const result = await downloadNative(resolveUrl(shipment.label_url), 'shipping-label');
      if (!result?.ok) toast.error(result?.message || 'Could not open the shipping label. Please try again.');
    } catch {
      toast.error('Could not open the shipping label. Please try again.');
    } finally {
      setOpening(false);
    }
  };
  return (
    <section className="ap-shipping-label" aria-label="Shipping label">
      <h3>Shipping label</h3>
      {shipment?.label_url ? (
        <>
          <p>Print the label and paste it on the outside of your product package.</p>
          <a className="ap-btn ap-btn--block" href={resolveUrl(shipment.label_url)} target="_blank" rel="noopener noreferrer" onClick={openLabel} aria-disabled={opening || undefined} data-testid="download-shipping-label">{opening ? 'Opening label…' : 'Download & print label'}</a>
        </>
      ) : isAwaitingLabel(shipment) ? (
        <>
          <p>The admin will generate your shipping label. It will appear here when ready.</p>
          <div className="ap-shipping-label-wait" role="status" data-testid="awaiting-admin-label"><ClipboardList size={18} /><span>Waiting for admin to generate label</span></div>
        </>
      ) : <p>No shipping label is available for this shipment.</p>}
    </section>
  );
}
