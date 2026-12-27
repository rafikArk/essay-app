import { flushSync, mount, tick, unmount } from 'svelte';
import { undo } from '@tiptap/pm/history';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createEditor, setEditable } from '../../editor/createEditor';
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

// jsdom has no layout. The focus of a field scrolls to its cursor.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects ??= noRects;
(Text.prototype as unknown as Range).getClientRects = noRects;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();

describe('RewriteMode', () => {
  test('changes nothing in a trashed essay', async () => {
    await click('Add version');
    setEditable(editor, false);
    await tick();
    flushSync();
    const before = editor.getJSON();
    expect(buttons('Add version')[0].disabled).toBe(true);
    const cards = [...document.querySelectorAll<HTMLElement>('.version-card .ProseMirror')];
    expect(cards.map((card) => card.getAttribute('contenteditable'))).toEqual(['false', 'false']);
    // A view-only version can take the keyboard focus (FR-034).
    expect(cards.map((card) => card.getAttribute('tabindex'))).toEqual(['0', '0']);
    await click('Add version');
    for (const button of document.querySelectorAll<HTMLButtonElement>('.version-card button')) {
      button.click();
    }
    await tick();
    flushSync();
    expect(editor.getJSON()).toEqual(before);
  });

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
    // Room for the toast below the buttons.
    expect(document.querySelector('.rewrite')!.classList).toContain('noticed');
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

  const card = (slot: number) =>
    document.querySelectorAll<HTMLElement & { editor: typeof editor }>(
      '.version-card .ProseMirror',
    )[slot];

  function press(target: Element, key: string, ctrlKey = false, shiftKey = false): void {
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        ctrlKey,
        shiftKey,
        bubbles: true,
        cancelable: true,
      }),
    );
    flushSync();
  }

  test('Ctrl+Enter adds a copy of the focused version', async () => {
    press(card(0), 'Enter', true);
    await tick();
    card(1).editor.commands.setContent('<p>Second.</p>');
    card(0).editor.commands.focus();
    flushSync();
    press(card(0), 'Enter', true);
    await tick();
    expect(fields()).toEqual(['Two words.', 'Two words.', 'Second.']);
  });

  test('Ctrl+Shift+Enter chooses, but not an empty version', async () => {
    press(card(0), 'Enter', true);
    await tick();
    card(1).editor.commands.clearContent(true);
    flushSync();
    press(card(1), 'Enter', true, true);
    expect(body()).toBe('One. Two words.');
    card(1).editor.commands.setContent('<p>New text.</p>', {
      emitUpdate: true,
    });
    flushSync();
    press(card(1), 'Enter', true, true);
    expect(body()).toBe('One. New text.');
  });

  test('Ctrl+Shift+Backspace deletes the focused version, but not the chosen one', async () => {
    press(card(0), 'Enter', true);
    await tick();
    press(card(0), 'Backspace', true, true);
    expect(fields()).toHaveLength(2);
    press(card(1), 'Backspace', true, true);
    expect(fields()).toEqual(['Two words.']);
  });

  test('the arrows move between versions at the first and the last line', async () => {
    press(card(0), 'Enter', true);
    await tick();
    // The focus of a field is one frame later.
    const focused = (slot: number, from: number) =>
      vi.waitFor(() => {
        expect(document.activeElement).toBe(card(slot));
        expect(card(slot).editor.state.selection.from).toBe(from);
      });
    await focused(1, 11);
    card(0).editor.commands.focus('start');
    await focused(0, 1);
    const edge = vi.spyOn(card(0).editor.view, 'endOfTextblock').mockReturnValue(false);
    press(card(0), 'ArrowDown');
    expect(edge).toHaveBeenLastCalledWith('down');
    edge.mockReturnValue(true);
    press(card(0), 'ArrowDown');
    await focused(1, 1);
    vi.spyOn(card(1).editor.view, 'endOfTextblock').mockReturnValue(true);
    press(card(1), 'ArrowUp');
    await focused(0, 11);
  });

  test('Mod-K in a version opens the link dialog', () => {
    press(card(0), 'k', true);
    expect(document.querySelector('dialog input')).not.toBeNull();
    press(document.querySelector('dialog input')!, 'Escape');
    expect(get(editorMode)).toBe('rewrite');
  });

  test('Escape closes and puts the cursor in the sentence', () => {
    press(card(0), 'Escape');
    expect(get(editorMode)).toBe('write');
    expect(editor.state.selection.from).toBe(6);
  });
});
