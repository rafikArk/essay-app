import { flushSync, mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import { createEditor, setEditable } from '../editor/createEditor';
import Toolbar from './Toolbar.svelte';

it('marks the selection as a foreign term (FR-032)', () => {
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  const target = document.createElement('div');
  const toolbar = mount(Toolbar, { target, props: { editor } });
  flushSync();
  editor.commands.selectAll();
  const button = target.querySelector<HTMLButtonElement>('[aria-keyshortcuts="Control+Shift+L"]')!;
  button.click();
  flushSync();
  expect(editor.isActive('foreignTerm')).toBe(true);
  expect(button.getAttribute('aria-pressed')).toBe('true');
  unmount(toolbar);
  editor.destroy();
});

// A restore makes the open essay editable while the toolbar is mounted.
it('follows the editable state of the editor', () => {
  const editor = createEditor({ lang: 'en', content: '<p>word</p>', readOnly: true });
  const target = document.createElement('div');
  const toolbar = mount(Toolbar, { target, props: { editor } });
  flushSync();
  const button = target.querySelector<HTMLButtonElement>('[aria-keyshortcuts="Control+Shift+L"]')!;
  expect(button.disabled).toBe(true);
  setEditable(editor, true);
  flushSync();
  expect(button.disabled).toBe(false);
  unmount(toolbar);
  editor.destroy();
});

it('has a button for each block type, format, undo, and redo', () => {
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  const target = document.createElement('div');
  const toolbar = mount(Toolbar, { target, props: { editor } });
  flushSync();
  const button = (keys: string) =>
    target.querySelector<HTMLButtonElement>(`[aria-keyshortcuts="Control+${keys}"]`)!;
  const commands = ['Alt+0', 'Alt+1', 'Alt+2', 'Alt+3', 'Shift+8', 'Shift+7', 'Shift+9', 'Shift+B'];
  for (const keys of [...commands, 'B', 'I', 'Shift+X', 'Shift+H', 'Alt+F', 'Z', 'Shift+Z']) {
    expect(button(keys), keys).not.toBeNull();
  }
  expect(button('Z').disabled).toBe(true);
  button('Alt+2').click();
  flushSync();
  expect(editor.isActive('heading', { level: 2 })).toBe(true);
  expect(button('Alt+2').getAttribute('aria-pressed')).toBe('true');
  button('Z').click();
  flushSync();
  expect(editor.isActive('heading')).toBe(false);
  button('Shift+Z').click();
  flushSync();
  expect(editor.isActive('heading')).toBe(true);
  unmount(toolbar);
  editor.destroy();
});
