import { getShipmentTrackingUrl } from '../utils/shipmentTracking';

export default function TrackOrderLink({ shipment, className = 'link' }) {
  const url = getShipmentTrackingUrl(shipment);
  if (!url) return null;
  return <a href={url} className={className} target="_blank" rel="noopener noreferrer">Track order ↗</a>;
}
