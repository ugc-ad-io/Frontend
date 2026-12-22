export function isShipmentDelivered(shipment, received = false) {
  return received || ['delivered', 'received'].includes(shipment?.courier_status || shipment?.status);
}

export function shipmentDeliveryText(shipment, received, formatDate) {
  if (isShipmentDelivered(shipment, received)) {
    return shipment?.delivered_at ? formatDate(shipment.delivered_at) : 'Delivered';
  }
  const expected = shipment?.expected_delivery_at || shipment?.expected_delivery;
  return expected ? formatDate(expected) : 'Awaiting courier update';
}

export function getShipmentTrackingUrl(shipment) {
  if (!shipment) return '';
  for (const value of [shipment.courier_tracking_url, shipment.tracking_url]) {
    try {
      const url = new URL(value);
      if (['https:', 'http:'].includes(url.protocol)) return url.href;
    } catch {
      // An AWB can still provide tracking when the courier URL is missing.
    }
  }
  const courier = [shipment.courier_partner, shipment.courier_name, shipment.courier].filter(Boolean).join(' ');
  const awb = String(shipment.tracking_id || shipment.tracking_number || '').trim();
  if (!/\bdelhivery\b/i.test(courier) || !awb) return '';
  return `https://www.delhivery.com/tracking?waybill=${encodeURIComponent(awb)}`;
}
