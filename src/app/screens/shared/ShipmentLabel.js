import { mediaUrl } from '../../../utils/mediaUrl';
import { shipmentLabelState } from '../../../utils/shipmentLabelState';

export const isTestShipment = (shipment) => Boolean(shipment?.is_test)
  || /^(TEST|MOCK)/i.test(shipment?.tracking_number || '')
  || /test shipment|mock/i.test(shipment?.courier_name || '');

export default function ShipmentLabel({ shipment }) {
  const test = isTestShipment(shipment);
  const state = shipmentLabelState(shipment);
  const waiting = !shipment?.label_url && !['shipped', 'in_transit', 'delivered', 'received', 'returned', 'lost'].includes(String(shipment?.status || '').toLowerCase());
  return <section className="ap-card ap-sm-kv" data-testid="app-shipping-label">
    <h3>Shipping label</h3>
    {test ? <p role="status">Test shipment: no real courier booking, pickup or courier charge. No label needs printing.</p>
      : state.canDownload ? <>
        <p>Print the label and paste it on the outside of your product package.</p>
        <a className="ap-btn ap-btn--sm" href={mediaUrl(shipment.label_url)} target="_blank" rel="noopener noreferrer">Download &amp; print label</a>
      </> : state.addressPending ? <p role="status">{state.guidance}</p> : waiting ? <p role="status">Waiting for admin to generate label. It will appear here when ready.</p>
        : <p>No shipping label is available for this shipment.</p>}
  </section>;
}
