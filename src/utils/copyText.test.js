import { copyText } from './copyText';

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  document.execCommand = jest.fn(() => true);
});
afterEach(() => { delete window.ReactNativeWebView; delete document.execCommand; document.body.innerHTML = ''; });

test('uses the browser clipboard when available', async () => {
  const writeText = jest.fn().mockResolvedValue();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await copyText('shared password');
  expect(writeText).toHaveBeenCalledWith('shared password');
  expect(document.execCommand).not.toHaveBeenCalled();
});

test.each(['missing', 'denied'])('copies in WebViews with a %s clipboard API and removes the temporary password', async mode => {
  if (mode === 'denied') Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: jest.fn().mockRejectedValue(new Error('denied')) } });
  const button = document.createElement('button'); document.body.append(button); button.focus();
  document.execCommand.mockImplementation(command => {
    expect(command).toBe('copy');
    const input = document.activeElement;
    expect(input.value).toBe('shared password');
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe('shared password'.length);
    expect(input.readOnly).toBe(true);
    return true;
  });
  await copyText('shared password');
  expect(document.execCommand).toHaveBeenCalledTimes(1);
  expect(document.querySelector('textarea')).toBeNull();
  expect(document.activeElement).toBe(button);
});

test('failed fallback reports failure and cleans up the temporary secret', async () => {
  document.execCommand.mockReturnValue(false);
  await expect(copyText('shared password')).rejects.toThrow('Clipboard is unavailable');
  expect(document.querySelector('textarea')).toBeNull();
});

test('keeps the original document selection after copying', async () => {
  const node = document.createElement('p'); node.textContent = 'Original selection'; document.body.append(node);
  const range = document.createRange(); range.selectNodeContents(node);
  const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
  await copyText('demo@example.com');
  expect(selection.toString()).toBe('Original selection');
});


test('uses the original tap gesture in the app before trying a restricted async clipboard', async () => {
  window.ReactNativeWebView = { postMessage: jest.fn() };
  const writeText = jest.fn().mockRejectedValue(new Error('restricted'));
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await copyText('UGC123');
  expect(document.execCommand).toHaveBeenCalledWith('copy');
  expect(writeText).not.toHaveBeenCalled();
  expect(document.querySelector('textarea')).toBeNull();
});
