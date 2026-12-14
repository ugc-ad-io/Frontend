import { useEffect, useState } from 'react';
import axios from 'axios';
import { apiErrorMessage } from '../utils/apiError';

const API = `${process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000'}/api`;
const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export function useHireQuote(campaignId, creatorId) {
  const [state, setState] = useState({ quote: null, error: '' });
  useEffect(() => {
    let active = true;
    setState({ quote: null, error: '' });
    if (campaignId && creatorId) {
      axios.get(`${API}/campaigns/${encodeURIComponent(campaignId)}/hire-quote`, { params: { creator_id: creatorId } })
        .then(({ data }) => { if (active) setState({ quote: data, error: '' }); })
        .catch((e) => { if (active) setState({ quote: null, error: apiErrorMessage(e, 'Could not load the payment details. Close and try again.') }); });
    }
    return () => { active = false; };
  }, [campaignId, creatorId]);
  return state;
}

export default function HireCostBreakdown({ quote, error, className = 'bui-sum' }) {
  if (error) return <p role="alert">{error}</p>;
  if (!quote) return <p role="status">Loading payment details…</p>;
  const rows = [
    ['Held in creator escrow', quote.amount],
    [`Platform fee (${quote.fee_percent}%)`, quote.platform_fee],
    ['Total cost', quote.total_cost],
    ...(quote.reserved_applied > 0 ? [['Already reserved from your wallet', quote.reserved_applied]] : []),
    [quote.reserved_applied > 0 ? 'Additional wallet deduction' : 'Wallet deduction now', quote.wallet_deduction],
    ...(quote.wallet_refund > 0 ? [['Surplus returned to wallet', quote.wallet_refund]] : []),
    ['Wallet after hiring', quote.wallet_after],
  ];
  return <div className={className}>{rows.map(([label, value]) => <div key={label} className={className === 'bui-sum' ? '' : 'ap-cp-kv'}><span>{label}</span><b>{money(value)}</b></div>)}</div>;
}
