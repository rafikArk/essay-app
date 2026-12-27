import { flushSync, mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import { createEditor, setEditable } from '../editor/createEditor';
import Toolbar from './Toolbar.svelte';
import source from './Toolbar.svelte?raw';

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
  const blockType = () => target.querySelector<HTMLButtonElement>('[aria-label^="Block type"]')!;
  const openBlocks = () => {
    blockType().click();
    flushSync();
  };
  openBlocks();
  for (const keys of ['Alt+0', 'Alt+1', 'Alt+2', 'Alt+3'])
    expect(button(keys), keys).not.toBeNull();
  const commands = ['Shift+8', 'Shift+7', 'Shift+9', 'Shift+B'];
  for (const keys of [...commands, 'B', 'I', 'Shift+X', 'Shift+H', 'Alt+F', 'K', 'Z', 'Shift+Z']) {
    expect(button(keys), keys).not.toBeNull();
  }
  expect(button('Z').disabled).toBe(true);
  button('Alt+2').click();
  flushSync();
  expect(editor.isActive('heading', { level: 2 })).toBe(true);
  expect(blockType().textContent).toContain('Heading 2');
  openBlocks();
  expect(button('Alt+2').getAttribute('aria-checked')).toBe('true');
  button('Z').click();
  flushSync();
  expect(editor.isActive('heading')).toBe(false);
  button('Shift+Z').click();
  flushSync();
  expect(editor.isActive('heading')).toBe(true);
  unmount(toolbar);
  editor.destroy();
});

it('shows the name and the shortcut of each block type, with no type icon (D91)', () => {
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  const target = document.createElement('div');
  const toolbar = mount(Toolbar, { target, props: { editor } });
  flushSync();
  target.querySelector<HTMLButtonElement>('[aria-label^="Block type"]')!.click();
  flushSync();
  const items = [...target.querySelectorAll('[role="menuitemradio"]')];
  expect(items.map((item) => [...item.querySelectorAll('bdi')].map((b) => b.textContent!.trim()))).toEqual([
    ['Paragraph', 'Ctrl+Alt+0'],
    ['Heading 1', 'Ctrl+Alt+1'],
    ['Heading 2', 'Ctrl+Alt+2'],
    ['Heading 3', 'Ctrl+Alt+3'],
  ]);
  // The one icon is the check mark of the current type.
  expect(items.map((item) => item.querySelectorAll('svg').length)).toEqual([1, 0, 0, 0]);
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

// The container queries hide commands in the bar. The same commands must be in "More".
it('has each command of the bar in the "More" menu, with no title attribute', () => {
  const editor = createEditor({ lang: 'en', content: '<p>word</p>' });
  const target = document.body.appendChild(document.createElement('div'));
  const toolbar = mount(Toolbar, { target, props: { editor } });
  flushSync();
  const inBar = (group: number) =>
    [...target.querySelectorAll(`[data-group="${group}"] [aria-keyshortcuts]`)].map((button) =>
      button.getAttribute('aria-keyshortcuts'),
    );
  target.querySelector<HTMLButtonElement>('[aria-label="More formatting"]')!.click();
  flushSync();
  for (const group of [1, 2, 3, 4]) {
    const items = [...target.querySelectorAll(`[role^="menuitem"][data-priority="${group}"]`)];
    // Group 1 also has the block type button, with no keys.
    expect(items.map((item) => item.getAttribute('aria-keyshortcuts'))).toEqual(inBar(group));
    expect(inBar(group)).toHaveLength(group === 1 ? 3 : 4);
  }
  expect(target.querySelector('[title]')).toBeNull();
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

// jsdom applies no container query, so this test reads the style text too.
it('has a short block type label for a narrow bar', () => {
  const editor = createEditor({ lang: 'en', content: '<h2>word</h2>' });
  const target = document.createElement('div');
  const toolbar = mount(Toolbar, { target, props: { editor } });
  flushSync();
  const button = target.querySelector<HTMLButtonElement>('[aria-label^="Block type"]')!;
  expect(button.querySelector('.short-text')!.textContent).toBe('H2');
  expect(button.querySelector('.full-text')!.textContent).toBe('Heading 2');
  expect(button.getAttribute('aria-label')).toBe('Block type: Heading 2');
  expect(source).toMatch(
    /@container \(inline-size < 248px\) \{[^@]*\.short-text\) \{\s*display: inline;/,
  );
  unmount(toolbar);
  editor.destroy();
});
