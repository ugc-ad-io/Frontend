// net_payable is authoritative when the server has already settled the payout.
export function creatorNetPayable(escrow = {}, gross = 0) {
  if (escrow.net_payable != null) return Number(escrow.net_payable);
  const deductions = escrow.deductions || [];
  const hasCommission = deductions.some(item => /commission|platform fee/i.test(item.label || ''));
  const rate = Number(escrow.creator_commission_percent ?? 20);
  const commission = hasCommission ? 0 : Number(escrow.commission_amount ?? Number(gross) * rate / 100);
  return Math.max(0, Math.round((Number(gross) - commission - deductions.reduce((sum, item) => sum + Number(item.amount || 0), 0)) * 100) / 100);
}
