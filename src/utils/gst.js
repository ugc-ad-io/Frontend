// GST is charged on top of a wallet top-up. The rate comes from the server
// (gst_percent); 0 / missing shows no GST, so we never quote a tax it won't charge.
export const rupeesExact = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export function withGst(amount, percent) {
  const base = Number(amount) || 0;
  const gst = Math.round(base * (Number(percent) || 0)) / 100;
  return { gst, total: Math.round((base + gst) * 100) / 100 };
}
