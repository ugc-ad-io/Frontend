import { shipmentLabelState } from './shipmentLabelState';

export function brandShipmentStatus(shipment = {}, receipt = {}) {
  const status = String(shipment.status || shipment.courier_status || '').toLowerCase();
  const delivered = Boolean(receipt.received_at || shipment.delivered_at || ['delivered', 'received'].includes(status));
  const shipped = delivered || Boolean(shipment.shipped_at || ['shipped', 'in_transit'].includes(status));
  const submitted = shipped || Boolean(shipment.requested_at || shipment.requested || shipment.tracking_id || shipment.tracking_number || shipment.label_url
    || ['requested', 'awaiting_dispatch', 'awaiting_pickup', 'label_generated'].includes(status));
  const labelState = shipmentLabelState({ ...shipment, status: delivered ? 'delivered' : shipped ? 'in_transit' : status });
  return {
    submitted, shipped, delivered,
    label: submitted ? labelState.label : 'Not shipped yet',
    tone: delivered ? 'ok' : shipped ? 'info' : 'warn',
    action: submitted ? 'View shipment' : 'Add shipment details',
    guidance: labelState.guidance,
  };
}
