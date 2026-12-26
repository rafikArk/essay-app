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
  ['title', '<textarea class="title" id="at"></textarea>'],
  ['topic', '<textarea class="topic" id="at"></textarea>'],
])('keeps the native menu in the %s', (_, html) => {
  expect(opens(html)).toBe(true);
});

it.each([
  ['page', '<p id="at">x</p>'],
  ['other input', '<input id="at">'],
  ['list title', '<span class="title" id="at">x</span>'],
  // The menu of a link has "Open Link".
  [
    'link in the editor',
    '<div class="essay-editor"><div class="ProseMirror"><a href="https://a.example"><u id="at">x</u></a></div></div>',
  ],
])('blocks the native menu on the %s', (_, html) => {
  expect(opens(html)).toBe(false);
});

/** Right clicks "#at" at x with the caret at offset, and returns the selected text. */
function rightClick(html: string, offset: number, x = 5): string {
  document.body.innerHTML = `<div class="essay-editor"><div class="ProseMirror">${html}</div></div>`;
  const at = document.getElementById('at')!;
  window.getSelection()!.collapse(at.firstChild, offset);
  // jsdom has no layout. Each word is 10 px square.
  Range.prototype.getClientRects = () =>
    [{ left: 0, right: 10, top: 0, bottom: 10 }] as unknown as DOMRectList;
  at.dispatchEvent(
    new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: 5 }),
  );
  return window.getSelection()!.toString();
}

it('selects the word below the pointer, so the menu can learn it', () => {
  expect(rightClick('<p id="at">one speling two</p>', 6)).toBe('speling');
  expect(rightClick('<p id="at">قال كتااب</p>', 6)).toBe('كتااب');
});

it('keeps the caret when the pointer is not on a word', () => {
  expect(rightClick('<p id="at">one two</p>', 7, 50)).toBe('');
});

it('selects the word at the caret of the title', () => {
  document.body.innerHTML = '<textarea class="title" id="at">one speling</textarea>';
  const at = document.getElementById('at') as HTMLTextAreaElement;
  at.setSelectionRange(6, 6);
  at.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  expect([at.selectionStart, at.selectionEnd]).toEqual([4, 11]);
});

it('stops when the caller removes the listener', () => {
  off();
  expect(opens('<p id="at">x</p>')).toBe(true);
});
