import axios from 'axios';
import { toast } from 'sonner';
import { apiErrorMessage } from './apiError';

// Return flow for a damaged / wrong product: brand requests -> creator ships back with
// tracking -> brand confirms. The backend keeps it as one "return_request" action card
// (status requested | shipped | received) on the deal.
// The return still in play: a card whose outcome (replace / refund) was chosen is finished and ignored.
export const returnCard = (deal) => {
  const card = [...(deal?.action_cards || [])].reverse().find((c) => c.type === 'return_request');
  return card && !card.resolution ? card : null;
};

export const RETURN_STEP = { requested: 'Return requested', shipped: 'Shipped back', received: 'Return received' };

// POST /deals/{deal_id}/return/{request|ship|received}. Toasts the outcome; true on success.
export async function dealReturnCall(api, dealId, action, body, okText) {
  try {
    await axios.post(`${api}/deals/${dealId}/return/${action}`, body || {});
    toast.success(okText);
    return true;
  } catch (error) {
    toast.error(apiErrorMessage(error, 'Action failed'));
    return false;
  }
}

export const DAMAGE_VIDEO_HINT = 'A video is required: show the package and the damaged or wrong item. The brand and UGCad use it to review your report.';
export const UNBOXING_PROOF_LINE = 'Upload this video to continue. If there is ever a dispute or a problem with the product, you will need this video as proof.';
