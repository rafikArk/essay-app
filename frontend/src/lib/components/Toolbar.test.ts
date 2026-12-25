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
  const button = target.querySelector('button')!;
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
  const button = target.querySelector('button')!;
  expect(button.disabled).toBe(true);
  setEditable(editor, true);
  flushSync();
  expect(button.disabled).toBe(false);
  unmount(toolbar);
  editor.destroy();
});
