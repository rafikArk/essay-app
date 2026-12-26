// Block types, formats, their shortcuts, and undo (FR-023, FR-025, FR-029).
import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor } from './createEditor';
import { press, type } from './extensions/test-helpers';

let editor: Editor;
afterEach(() => editor.destroy());

function start(lang: 'en' | 'ar', content = '<p>word</p>'): void {
  editor = createEditor({ lang, content });
  // The text of the first paragraph, or the caret in an empty paragraph.
  const end = editor.state.doc.firstChild!.content.size + 1;
  editor.commands.setTextSelection({ from: 1, to: end });
}

const mod = { ctrlKey: true };
const modShift = { ctrlKey: true, shiftKey: true };
const modAlt = { ctrlKey: true, altKey: true };
const blockTypes = () => editor.getJSON().content!.map((node) => node.type);

/** One undo gives the state before the command, and one redo gives the state after it. */
function undoRedo(run: () => void): void {
  const before = editor.getJSON();
  run();
  const after = editor.getJSON();
  expect(after).not.toEqual(before);
  press(editor, 'z', mod);
  expect(editor.getJSON()).toEqual(before);
  press(editor, 'z', modShift);
  expect(editor.getJSON()).toEqual(after);
  press(editor, 'z', mod);
  press(editor, 'y', mod);
  expect(editor.getJSON()).toEqual(after);
}

describe.each(['en', 'ar'] as const)('essay language %s', (lang) => {
  it.each([1, 2, 3])('makes heading %i and goes back to a paragraph', (level) => {
    start(lang);
    undoRedo(() => press(editor, String(level), modAlt));
    expect(editor.getJSON().content![0]).toMatchObject({ type: 'heading', attrs: { level } });
    editor.commands.setTextSelection(2);
    undoRedo(() => press(editor, '0', modAlt));
    expect(blockTypes()[0]).toBe('paragraph');
  });

  it.each([
    ['8', 'bulletList'],
    ['7', 'orderedList'],
    ['9', 'taskList'],
    ['b', 'blockquote'],
  ])('Mod-Shift-%s makes a %s', (key, name) => {
    start(lang);
    undoRedo(() => press(editor, key, modShift));
    expect(blockTypes()[0]).toBe(name);
  });

  it.each([
    ['b', mod, 'bold'],
    ['i', mod, 'italic'],
    ['x', modShift, 'strike'],
    ['h', modShift, 'highlight'],
  ])('formats with %s', (key, init, mark) => {
    start(lang);
    undoRedo(() => press(editor, key, init));
    expect(editor.isActive(mark)).toBe(true);
  });

  it.each([
    ['# ', 'heading'],
    ['## ', 'heading'],
    ['### ', 'heading'],
    ['- ', 'bulletList'],
    ['* ', 'bulletList'],
    ['1. ', 'orderedList'],
    ['[ ] ', 'taskList'],
    ['> ', 'blockquote'],
  ])('the input rule "%s" makes a %s with no markup', (input, name) => {
    start(lang, '<p></p>');
    type(editor, input);
    type(editor, 'a');
    expect(blockTypes()[0]).toBe(name);
    expect(editor.getText().trim()).toBe('a');
  });
});

it('nests checklist items and keeps the checked state through a reload', () => {
  // A click on a checkbox gives a change event only in the document.
  const element = document.body.appendChild(document.createElement('div'));
  editor = createEditor({ element, lang: 'en', content: '<p></p>' });
  editor.commands.setTextSelection(1);
  type(editor, '[ ] one');
  editor.commands.splitListItem('taskItem');
  type(editor, 'two');
  undoRedo(() => editor.commands.sinkListItem('taskItem'));
  editor.view.dom.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
  const saved = editor.getJSON();
  editor.destroy();
  editor = createEditor({ lang: 'en', content: saved });
  expect(editor.getJSON()).toEqual(saved);
  expect(JSON.stringify(saved)).toContain('"checked":true');
  element.remove();
});
