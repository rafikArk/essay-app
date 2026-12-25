import { flushSync, mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import { createEditor } from '../editor/createEditor';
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
