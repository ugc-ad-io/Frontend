export function shipmentLabelState(shipment = {}) {
  const status = String(shipment?.status || '').toLowerCase();
  const moving = ['shipped', 'in_transit', 'delivered', 'received'].includes(status);
  const missingPickup = !moving && status === 'awaiting_pickup_address';
  const missingDelivery = !moving && (status === 'awaiting_creator_address' || status === 'awaiting_delivery_address' || shipment?.awaiting_creator_address === true);
  const blocked = missingPickup || missingDelivery || ['cancelled', 'canceled', 'failed'].includes(status);
  const canDownload = Boolean(shipment?.label_url) && !blocked;
  const preparing = !moving && !blocked;
  const awaitingLabel = preparing && !canDownload;
  const label = missingPickup ? 'Awaiting pickup address'
    : missingDelivery ? 'Awaiting creator delivery address'
      : preparing && canDownload ? 'Label ready - awaiting courier pickup'
        : awaitingLabel ? 'Awaiting label'
          : status.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
  const guidance = missingPickup ? 'Submit your pickup address before the shipping label can be used.'
    : missingDelivery ? 'Waiting for the creator to confirm their delivery address before the shipping label can be used.'
      : awaitingLabel ? 'The admin will generate your shipping label. It will appear here when ready.'
        : canDownload && preparing ? 'Download and print the label, attach it to your package, and keep it ready for courier pickup.' : '';
  return { label, guidance, canDownload, awaitingLabel, preparing, addressPending: missingPickup || missingDelivery };
}
