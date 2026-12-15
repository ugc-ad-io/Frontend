// Keep the fallback synchronous so a WebView can use the original tap gesture.
function copyWithSelection(text) {
  if (typeof document.execCommand !== 'function') return false;
  const focused = document.activeElement;
  const selection = window.getSelection?.();
  const ranges = selection ? Array.from({ length: selection.rangeCount }, (_, index) => selection.getRangeAt(index).cloneRange()) : [];
  const input = document.createElement('textarea');
  input.value = text;
  input.readOnly = true;
  input.style.cssText = 'position:fixed;left:-9999px;top:0;font-size:16px;';
  document.body.appendChild(input);
  try {
    input.focus({ preventScroll: true });
    input.select(); input.setSelectionRange(0, text.length);
    return document.execCommand('copy') === true;
  } catch { return false; }
  finally {
    input.remove();
    focused?.focus?.({ preventScroll: true });
    if (selection) { selection.removeAllRanges(); ranges.forEach(range => selection.addRange(range)); }
  }
}

export async function copyText(value) {
  const text = String(value);
  if (window.ReactNativeWebView && copyWithSelection(text)) return;
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return; }
  } catch { /* Restricted clipboard APIs can still allow a user-initiated copy. */ }
  if (copyWithSelection(text)) return;
  throw new Error('Clipboard is unavailable');
}
