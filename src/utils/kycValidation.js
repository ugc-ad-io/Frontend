export const legalNameError = value => {
  const name = String(value || '').trim();
  const letters = name.match(/\p{L}/gu) || [];
  return letters.length >= 2 && /^[\p{L}\p{M}\s.'’\-]+$/u.test(name)
    ? '' : 'Enter your full legal name using letters.';
};

export const panError = value => /^[A-Z]{3}P[A-Z](?!0000)[0-9]{4}[A-Z]$/.test(String(value || '').trim().toUpperCase())
  ? '' : 'Enter a valid individual PAN (for example, ABCPD1234F).';

export const birthDateError = (value, today = new Date()) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return 'Enter a valid date of birth.';
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    return 'Enter a valid date of birth.';
  const age = today.getFullYear() - year - (today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day) ? 1 : 0);
  if (age < 0 || age > 120) return 'Enter a valid date of birth.';
  return age < 18 ? 'You must be at least 18 to receive payouts.' : '';
};
