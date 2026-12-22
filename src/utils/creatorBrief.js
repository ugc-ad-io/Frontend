// Legacy briefs contain brand accounting alongside the creative requirements.
// Remove the entire accounting entry, including any wrapped continuation lines.
export function creatorBriefText(text) {
  let hidden = false;
  return String(text || '').split(/\r?\n/).filter(line => {
    const label = line.trim().match(/^([A-Za-z][^:]{0,40}):/);
    if (label) hidden = /^(budget(?: visibility)?|commission|platform fee|total wallet debit)$/i.test(label[1].trim());
    return !hidden;
  }).join('\n');
}
