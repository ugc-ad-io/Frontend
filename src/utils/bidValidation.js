export const bidDetailsError = (days, proposal) => {
  if (!/^\d+$/.test(String(days)) || Number(days) < 1 || Number(days) > 14)
    return 'Estimated delivery must be a whole number from 1 to 14 days.';
  if (!String(proposal || '').trim()) return 'Describe why you are a good fit for this brief.';
  if (String(proposal).length > 1000) return 'Your application must be 1,000 characters or fewer.';
  return '';
};
