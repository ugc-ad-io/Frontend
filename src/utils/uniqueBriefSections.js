import { creatorBriefText } from './creatorBrief';

export default function uniqueBriefSections(sections = []) {
  const seen = new Set();
  return sections.map(s => ({ ...s, content: creatorBriefText(s.content), title: s.title === 'Timeline & Budget' ? 'Timeline' : s.title })).filter((s) => {
    const key = String(s.content || '').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!key || key === 'not specified' || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
