export const briefCategory = (b) => String(b?.category || b?.campaign?.product_category || b?.campaign?.category || b?.industryType || '').trim();

export function filterBriefs(briefs, { search = '', category = 'All Categories', budget = 'any', deadline = 'any', sort = 'newest' } = {}) {
  const q = search.trim().toLowerCase();
  return briefs.filter((b) => {
    const cat = briefCategory(b).toLowerCase();
    if (category !== 'All Categories' && cat !== category.toLowerCase()) return false;
    if (q && !`${b.title} ${b.brand} ${b.description} ${cat} ${(b.tags || []).join(' ')}`.toLowerCase().includes(q)) return false;
    const pay = Number(b.budgetMax || 0);
    if (budget === '0-2000' && pay >= 2000) return false;
    if (budget === '2000-5000' && (pay < 2000 || pay > 5000)) return false;
    if (budget === '5000-10000' && (pay <= 5000 || pay > 10000)) return false;
    if (budget === '10000+' && pay <= 10000) return false;
    // An unspecified deadline cannot satisfy an explicit deadline filter.
    if (deadline !== 'any' && (b.deliveryDays == null || (deadline === '7+' ? b.deliveryDays <= 7 : b.deliveryDays > Number(deadline)))) return false;
    return true;
  }).sort((a, b) => sort === 'highest' ? b.budgetMax - a.budgetMax : sort === 'recommended' ? b.matchScore - a.matchScore : b.createdAt - a.createdAt);
}
