export const shipmentStartDate = (campaign, creatorId, shipment, creatorCount) => (
  campaign.creator_started_at?.[creatorId]
  || (creatorCount === 1 ? campaign.work_started_at : null)
  || shipment?.requested_at
  || shipment?.created_at
  || null
);

export function shipmentWorkMatches(status, work = 'all') {
  return work === 'todo' ? status === 'pending' : work === 'done' ? status === 'delivered' : true;
}

export function shipmentDateKey(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function filterShipmentRows(rows, { query = '', campaign = '', from = '', to = '', sort = 'newest' }, { nameOf, shipmentOf, dateOf }) {
  const term = query.trim().toLowerCase();
  return rows.filter(row => {
    const shipment = shipmentOf(row) || {};
    const date = shipmentDateKey(dateOf(row));
    return (!campaign || row.c.id === campaign)
      && (!term || [nameOf(row), row.c.title, shipment.courier, shipment.courier_name, shipment.tracking_number].join(' ').toLowerCase().includes(term))
      && (!from || (date && date >= from))
      && (!to || (date && date <= to));
  }).sort((a, b) => {
    const aTime = Date.parse(dateOf(a));
    const bTime = Date.parse(dateOf(b));
    // Unknown dates stay last in either direction.
    if (Number.isNaN(aTime)) return Number.isNaN(bTime) ? 0 : 1;
    if (Number.isNaN(bTime)) return -1;
    return sort === 'oldest' ? aTime - bTime : bTime - aTime;
  });
}
