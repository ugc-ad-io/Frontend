export default function uniqueBriefSections(sections = []) {
  const seen = new Set();
  return sections.filter((s) => {
    const key = String(s.content || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!key || key === 'not specified' || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
