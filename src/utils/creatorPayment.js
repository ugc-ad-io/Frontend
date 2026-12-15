// net_payable is authoritative when the server has already settled the payout.
import { isOfferPending } from './orderUi';

export function creatorOrderAmount(deal) {
  const campaign = deal?.campaign || {};
  const terms = deal?.private_offer?.card?.fields || {};
  const agreed = [deal?.escrow?.held_amount, deal?.escrow?.amount, deal?.my_bid?.amount];
  const proposed = [deal?.private_offer?.proposed_amount, terms.modified_price, campaign.proposed_amount, terms.price, terms.amount];
  const budget = [campaign.total_budget, campaign.budget_max, campaign.budget_min];
  return [...(isOfferPending(deal) ? proposed : []), ...agreed, ...budget]
    .map(Number).find(value => Number.isFinite(value) && value > 0) || 0;
}

export function creatorNetPayable(escrow = {}, gross = 0) {
  if (escrow.net_payable != null) return Number(escrow.net_payable);
  const deductions = escrow.deductions || [];
  const hasCommission = deductions.some(item => /commission|platform fee/i.test(item.label || ''));
  const rate = Number(escrow.creator_commission_percent ?? 20);
  const commission = hasCommission ? 0 : Number(escrow.commission_amount ?? Number(gross) * rate / 100);
  return Math.max(0, Math.round((Number(gross) - commission - deductions.reduce((sum, item) => sum + Number(item.amount || 0), 0)) * 100) / 100);
}
