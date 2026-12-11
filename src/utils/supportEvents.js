export const SUPPORT_EVENT = 'ugcad:open-support';
export const openSupportTicket = (context = {}) => window.dispatchEvent(new CustomEvent(SUPPORT_EVENT, { detail: { newTicket: true, ...context } }));
