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
    target.querySelector<HTMLButtonElement>(`[aria-keyshortcuts~="Control+${keys}"]`)!;
  const commands = ['Alt+0', 'Alt+1', 'Alt+2', 'Alt+3', 'Shift+8', 'Shift+7', 'Shift+9', 'Shift+B'];
  for (const keys of [...commands, 'B', 'I', 'Shift+X', 'Shift+H', 'Alt+F', 'K', 'Z', 'Shift+Z']) {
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

it('adds a link from the dialog, and refuses another scheme (FR-024)', () => {
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  // A form that is not in the document does not submit.
  const target = document.body.appendChild(document.createElement('div'));
  const toolbar = mount(Toolbar, { target, props: { editor } });
  flushSync();
  editor.commands.selectAll();
  target.querySelector<HTMLButtonElement>('[aria-keyshortcuts="Control+K"]')!.click();
  flushSync();
  const save = (address: string) => {
    const input = target.querySelector('input')!;
    input.value = address;
    input.dispatchEvent(new Event('input'));
    target.querySelector('form')!.requestSubmit();
    flushSync();
  };
  save('file:///etc/passwd');
  expect(target.querySelector('[role="alert"]')).not.toBeNull();
  expect(editor.isActive('link')).toBe(false);
  save('example.com');
  expect(target.querySelector('dialog')).toBeNull();
  expect(editor.getAttributes('link').href).toBe('https://example.com');
  unmount(toolbar);
  editor.destroy();
  target.remove();
});

// A change of essay mounts the toolbar for a moment with the destroyed editor.
it('mounts with a destroyed editor', () => {
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  editor.destroy();
  const target = document.createElement('div');
  expect(() => {
    const toolbar = mount(Toolbar, { target, props: { editor } });
    flushSync();
    unmount(toolbar);
  }).not.toThrow();
});
