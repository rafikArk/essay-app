import { afterEach, expect, it } from 'vitest';
import { blockNativeMenu } from './contextMenu';

const off = blockNativeMenu(window);

afterEach(() => void (document.body.innerHTML = ''));

/** True when the native menu can open on the element "#at". */
function opens(html: string): boolean {
  document.body.innerHTML = html;
  const at = document.getElementById('at')!;
  return at.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
}

it.each([
  ['editor', '<div class="essay-editor"><div class="ProseMirror"><p id="at">x</p></div></div>'],
  ['footnote editor', '<span class="footnote-popover"><span id="at">x</span></span>'],
  ['title', '<input class="title" id="at">'],
  ['topic', '<input class="topic" id="at">'],
])('keeps the native menu in the %s', (_, html) => {
  expect(opens(html)).toBe(true);
});

it.each([
  ['page', '<p id="at">x</p>'],
  ['other input', '<input id="at">'],
  ['list title', '<span class="title" id="at">x</span>'],
])('blocks the native menu on the %s', (_, html) => {
  expect(opens(html)).toBe(false);
});

it('stops when the caller removes the listener', () => {
  off();
  expect(opens('<p id="at">x</p>')).toBe(true);
});
