import type { Editor } from '@tiptap/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openExternal, openIPv6Link } from '../api';
import { createEditor } from './createEditor';
import { applyLink, browserUrl, LINK_REQUEST, normalizeHref } from './linkPolicy';

vi.mock('../api', () => ({
  openExternal: vi.fn(),
  openIPv6Link: vi.fn(() => Promise.resolve()),
}));

const linked = (href: string) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'see ' },
        { type: 'text', text: 'this', marks: [{ type: 'link', attrs: { href } }] },
      ],
    },
  ],
});

let editor: Editor | undefined;

function open(content: string | object, readOnly = false): Editor {
  const element = document.body.appendChild(document.createElement('div'));
  editor = createEditor({ element, lang: 'en', content, readOnly });
  return editor;
}

/** Sends a mouse event to the link. False means that the app cancelled the default. */
function fire(type: string, init: MouseEventInit = {}): boolean {
  const anchor = editor!.view.dom.querySelector('a')!;
  return anchor.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
}

beforeEach(() => void vi.clearAllMocks());
afterEach(() => {
  editor?.destroy();
  document.body.replaceChildren();
});

describe('link clicks (FR-024)', () => {
  it('opens with Ctrl+click while the writer edits', () => {
    open(linked('https://example.com/a'));
    expect(fire('click', { ctrlKey: true })).toBe(false);
    expect(openExternal).toHaveBeenCalledExactlyOnceWith('https://example.com/a');
  });

  it('only moves the cursor with a plain click while the writer edits', () => {
    open(linked('https://example.com/a'));
    expect(fire('click')).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('opens with a plain click in a view-only essay', () => {
    open(linked('mailto:a@example.com'), true);
    expect(fire('click')).toBe(false);
    expect(openExternal).toHaveBeenCalledExactlyOnceWith('mailto:a@example.com');
  });

  it('never lets the webview follow a link', () => {
    open(linked('https://example.com'), true);
    expect(fire('click', { button: 1 })).toBe(false);
    expect(fire('auxclick', { button: 1 })).toBe(false);
    expect(fire('dragstart')).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('opens a link to an IPv6 host with its brackets', () => {
    open(linked('http://[::1]:8080/a'), true);
    expect(fire('click')).toBe(false);
    expect(openIPv6Link).toHaveBeenCalledExactlyOnceWith('http://[::1]:8080/a');
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('does not open another scheme', () => {
    open('<p>x</p>', true);
    editor!.view.dom.innerHTML = '<p><a href="file:///etc/passwd">x</a></p>';
    expect(fire('click')).toBe(false);
    expect(openExternal).not.toHaveBeenCalled();
  });
});

describe('the address that the writer types', () => {
  it.each([
    ['https://example.com/a', 'https://example.com/a'],
    [' example.com ', 'https://example.com'],
    ['example.com:8080/a', 'https://example.com:8080/a'],
    ['a@example.com', 'mailto:a@example.com'],
    ['HTTP://example.com', 'HTTP://example.com'],
    ['https://exa‏mple.com', 'https://example.com'],
  ])('%j gives %j', (typed, href) => {
    expect(normalizeHref(typed)).toBe(href);
  });

  it.each([
    'file:///etc/passwd',
    'javascript:alert(1)',
    'data:text/html,x',
    'ftp://example.com',
    'two words',
    'https://',
    'mailto:',
  ])('rejects %j', (typed) => {
    expect(normalizeHref(typed)).toBeNull();
  });

  // Wails BrowserOpenURL drops an address with one of these characters.
  it('encodes the characters that the Wails runtime refuses', () => {
    const url = browserUrl('https://example.com/~a/(b);c!?q=[1]*{2}|$&r=1#d');
    expect(url).not.toMatch(/[;|`$\\<>*{}[\]()~! ]/);
    expect(decodeURIComponent(url)).toBe('https://example.com/~a/(b);c!?q=[1]*{2}|$&r=1#d');
  });
});

describe('add, edit, and remove a link', () => {
  const links = () =>
    Array.from(editor!.view.dom.querySelectorAll('a'), (a) => [
      a.textContent,
      a.getAttribute('href'),
    ]);

  it('links the selection', () => {
    open('<p>word</p>').commands.selectAll();
    expect(applyLink(editor!, 'example.com')).toBe(true);
    expect(links()).toEqual([['word', 'https://example.com']]);
  });

  it('inserts the address when nothing is selected', () => {
    open('<p></p>');
    applyLink(editor!, 'example.com');
    expect(links()).toEqual([['example.com', 'https://example.com']]);
  });

  it('changes and removes the whole link at the cursor', () => {
    open(linked('https://example.com')).commands.setTextSelection(7);
    applyLink(editor!, 'https://example.org');
    expect(links()).toEqual([['this', 'https://example.org']]);
    editor!.commands.setTextSelection(7);
    applyLink(editor!, '');
    expect(links()).toEqual([]);
    expect(editor!.getText()).toBe('see this');
  });

  it('keeps the document for a rejected scheme', () => {
    open('<p>word</p>').commands.selectAll();
    expect(applyLink(editor!, 'javascript:alert(1)')).toBe(false);
    expect(links()).toEqual([]);
  });

  it('asks for the dialog with Mod-K, only while the writer edits', () => {
    const asked = vi.fn();
    open('<p>word</p>').view.dom.addEventListener(LINK_REQUEST, asked);
    editor!.commands.keyboardShortcut('Mod-k');
    expect(asked).toHaveBeenCalledOnce();
    editor!.setEditable(false);
    editor!.commands.keyboardShortcut('Mod-k');
    expect(asked).toHaveBeenCalledOnce();
  });
});
