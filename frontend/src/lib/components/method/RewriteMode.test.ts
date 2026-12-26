import { flushSync, mount, tick, unmount } from 'svelte';
import { undo } from '@tiptap/pm/history';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createEditor } from '../../editor/createEditor';
import { versionsOf } from '../../method/query';
import { editorMode } from '../../stores/ui';
import RewriteMode from './RewriteMode.svelte';

let editor: ReturnType<typeof createEditor>;
let component: object;

const buttons = (name: string) =>
  [...document.querySelectorAll('button')].filter((b) => b.textContent!.trim() === name);
const fields = () =>
  [...document.querySelectorAll<HTMLElement>('.version-card .ProseMirror')].map(
    (field) => field.textContent,
  );
const body = () => editor.state.doc.textContent;

async function click(name: string): Promise<void> {
  buttons(name)[0].click();
  await tick();
  flushSync();
}

beforeEach(() => {
  editorMode.set('rewrite');
  editor = createEditor({ lang: 'en', content: '<p>One. Two words.</p>' });
  editor.commands.setTextSelection(8);
  component = mount(RewriteMode, {
    target: document.body,
    props: { editor, topic: 'Topic', lang: 'en' },
  });
  flushSync();
});

afterEach(() => {
  void unmount(component);
  editor.destroy();
  document.body.innerHTML = '';
});

describe('RewriteMode', () => {
  test('shows the sentence as the only version, and writes nothing', () => {
    expect(fields()).toEqual(['Two words.']);
    expect(document.body.textContent).toContain('1 version');
    expect(versionsOf(editor.state.doc)).toEqual({});
  });

  test('adds a copy, and one undo removes it with the sentence id', async () => {
    await click('Add version');
    expect(fields()).toEqual(['Two words.', 'Two words.']);
    undo(editor.state, editor.view.dispatch);
    flushSync();
    expect(fields()).toEqual(['Two words.']);
    expect(versionsOf(editor.state.doc)).toEqual({});
  });

  test('chooses a version', async () => {
    await click('Add version');
    const field = document.querySelectorAll<HTMLElement & { editor: typeof editor }>(
      '.version-card .ProseMirror',
    )[1];
    field.editor.commands.setContent('<p>New text.</p>');
    flushSync();
    expect(body()).toBe('One. Two words.');
    await click('Choose');
    expect(body()).toBe('One. New text.');
    expect(fields()).toEqual(['Two words.', 'New text.']);
    expect(document.body.textContent).toContain('2 versions');
  });

  test('an edit of the chosen card changes the essay, and one undo reverses it', () => {
    const field = document.querySelector<HTMLElement & { editor: typeof editor }>(
      '.version-card .ProseMirror',
    )!;
    field.editor.commands.insertContentAt(1, 'A');
    field.editor.commands.insertContentAt(2, 'B');
    flushSync();
    expect(body()).toBe('One. ABTwo words.');
    undo(editor.state, editor.view.dispatch);
    flushSync();
    expect(body()).toBe('One. Two words.');
    expect(versionsOf(editor.state.doc)).toEqual({});
    expect(fields()).toEqual(['Two words.']);
  });

  test('Close puts the cursor in the sentence', async () => {
    await click('Close');
    expect(get(editorMode)).toBe('write');
    expect(editor.state.selection.from).toBe(6);
  });
});
