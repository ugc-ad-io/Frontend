// Use the server's file labels when available, including for a single file.
// Older submissions can have URLs without labels or a stage; keep those openable.
export function workReviewFiles(item) {
  const labeled = (item.labeledFiles || []).filter(file => file?.url);
  const files = labeled.length ? labeled : (item.files || []).filter(Boolean).map(url => ({
    url, kind: item.stage === 'raw' ? 'raw' : item.stage === 'edited' ? 'edited' : 'file',
  }));
  return files.map(file => ({ ...file, label: file.kind === 'raw' ? 'Raw file'
    : file.kind === 'edited' ? 'Edited file' : file.label || 'View file' }));
}
