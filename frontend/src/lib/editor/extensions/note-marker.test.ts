// The note marker of a sentence (specs/002-method-tools/contracts/screens.md "Notes tab").
import type { Editor, JSONContent } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor } from '../createEditor';
import { NOTE_OPEN, setNoteMarkers } from './note-marker';

const A = 'sentenceaaaa';
const B = 'sentencebbbb';
const OLD = 'sentenceoldo';

let editor: Editor;
afterEach(() => editor.destroy());

const text = (value: string, ref?: string): JSONContent => ({
  type: 'text',
  text: value,
  ...(ref ? { marks: [{ type: 'sentenceRef', attrs: { id: ref } }] } : {}),
});

function open(content: JSONContent[], versions: object = {}) {
  editor = createEditor({
    element: document.body.appendChild(document.createElement('div')),
    lang: 'en',
    content: {
      type: 'doc',
      attrs: { versions },
      content: [{ type: 'paragraph', attrs: { id: 'block0000000a' }, content }],
    },
  });
}

const entry = (aliases: string[] = []) => ({ list: [null], aliases });
const two = () =>
  open([text('One. ', A), text('Two here.', B), text(' Three.')], { [A]: entry(), [B]: entry() });

const markers = () => [...editor.view.dom.querySelectorAll<HTMLElement>('.note-marker')];
/** The essay text before each marker. */
const before = () =>
  markers().map((marker) => {
    const range = document.createRange();
    range.setStart(editor.view.dom, 0);
    range.setEndBefore(marker);
    return range.toString();
  });

describe('note marker', () => {
  it('shows at the end of each sentence with notes', () => {
    two();
    expect(markers()).toHaveLength(0);
    setNoteMarkers(editor, [A], 'Has notes');
    expect(before()).toEqual(['One.']);
    expect(markers()[0].getAttribute('aria-label')).toBe('Has notes');
    setNoteMarkers(editor, [A, B], 'Has notes');
    expect(before()).toEqual(['One.', 'One. Two here.']);
  });

  it('goes to the end of the sentence when the mark stops before it', () => {
    open([text('One', A), text(' more. Two.')], { [A]: entry() });
    setNoteMarkers(editor, [A], 'Has notes');
    expect(before()).toEqual(['One more.']);
  });

  it('shows for an alias, one time for each sentence', () => {
    open([text('One.', A), text(' Two.')], { [A]: entry([OLD]) });
    setNoteMarkers(editor, [OLD, A], 'Has notes');
    expect(before()).toEqual(['One.']);
  });

  it('follows the sentence, and goes away with it', () => {
    two();
    setNoteMarkers(editor, [B], 'Has notes');
    editor.commands.insertContentAt(1, 'Zero. ');
    expect(before()).toEqual(['Zero. One. Two here.']);
    editor.commands.deleteRange({ from: 12, to: 21 });
    expect(markers()).toHaveLength(0);
    editor.commands.undo();
    expect(markers()).toHaveLength(1);
  });

  it('does not change the document', () => {
    two();
    const doc = editor.state.doc;
    setNoteMarkers(editor, [A], 'Has notes');
    expect(editor.state.doc).toBe(doc);
    expect(editor.getText()).toBe('One. Two here. Three.');
  });

  it('asks for the notes of the sentence on a click', () => {
    two();
    setNoteMarkers(editor, [B], 'Has notes');
    const asked: string[] = [];
    const listen = (event: Event) => asked.push((event as CustomEvent<string>).detail);
    window.addEventListener(NOTE_OPEN, listen);
    markers()[0].click();
    window.removeEventListener(NOTE_OPEN, listen);
    expect(asked).toEqual([B]);
  });
});
