// Ctrl+F, Ctrl+H, F3, and Shift+F3 in the window (contracts/screens.md "Find bar").
import type { Editor } from '@tiptap/core';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor } from '../editor/createEditor';
import { editorMode, findRequest } from '../stores/ui';
import { findShortcut } from './keys';
import { findKey, setFind } from './plugin';

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => () => {} }));

let editor: Editor;
let element: HTMLElement;

beforeEach(() => {
  editorMode.set('write');
  findRequest.set(null);
  document.body.innerHTML =
    '<section data-pane="editor"><input class="title"><div class="find-bar"><input class="query"></div></section>' +
    '<div data-pane="method"><button></button></div><div data-pane="sheetList"><button></button></div>';
  element = document.querySelector('[data-pane="editor"]')!.appendChild(document.createElement('div'));
  editor = createEditor({ element, lang: 'en', content: '<p>cat and dog</p><p>cat</p>' });
});
afterEach(() => editor.destroy());

/** The result of the key, from the given element. */
function press(selector: string, key: string, init: KeyboardEventInit = { ctrlKey: true }) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  let used = false;
  const target = document.querySelector(selector)!;
  const listen = (e: Event) => (used = findShortcut(e as KeyboardEvent, editor));
  target.addEventListener('keydown', listen, { once: true });
  target.dispatchEvent(event);
  return { used, prevented: event.defaultPrevented };
}

const request = () => get(findRequest);

describe('Ctrl+F and Ctrl+H', () => {
  it('act in the editor pane and in the method pane only', () => {
    expect(press('[data-pane="sheetList"] button', 'f')).toEqual({ used: false, prevented: false });
    expect(request()).toBeNull();
    expect(press('[data-pane="method"] button', 'f')).toEqual({ used: true, prevented: true });
    expect(request()).toEqual({ replace: false, query: undefined });
    press('.title', 'h');
    expect(request()).toEqual({ replace: true, query: undefined });
  });

  it('take a one-line selection as the query', () => {
    editor.commands.setTextSelection({ from: 1, to: 4 });
    press('.ProseMirror', 'f');
    expect(request()).toEqual({ replace: false, query: 'cat' });
  });

  it('do not take a selection of two lines, or a selection from the find bar', () => {
    editor.commands.setTextSelection({ from: 1, to: 17 });
    press('.ProseMirror', 'f');
    expect(request()!.query).toBeUndefined();
    editor.commands.setTextSelection({ from: 1, to: 4 });
    press('.query', 'f');
    expect(request()!.query).toBeUndefined();
  });
});

describe('F3 and Shift+F3', () => {
  const current = () => findKey.getState(editor.state)!.current;

  it('move between the matches while the bar is open', () => {
    editor.view.dispatch(setFind(editor.state.tr, { open: true, query: 'cat' }));
    expect(press('.query', 'F3', {})).toEqual({ used: true, prevented: true });
    expect(current()).toBe(1);
    press('.ProseMirror', 'F3', { shiftKey: true });
    expect(current()).toBe(0);
    expect(request()).toBeNull();
  });

  it('open the bar while it is closed', () => {
    press('.ProseMirror', 'F3', {});
    expect(request()).toEqual({ replace: false, query: undefined });
  });
});
