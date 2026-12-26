import type { Editor, JSONContent } from '@tiptap/core';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SetAsideEntry, Versions } from '../../method/types';
import { createEditor } from '../createEditor';

let editor: Editor;
afterEach(() => editor?.destroy());

const X = 'sent0000000x';
const Y = 'sent0000000y';
const text = (value: string, ref?: string): JSONContent => ({
  type: 'text',
  text: value,
  ...(ref ? { marks: [{ type: 'sentenceRef', attrs: { id: ref } }] } : {}),
});
const para = (name: string, ...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  attrs: { id: `block0000000${name}` },
  content,
});
const versions: Versions = {
  [X]: { list: [null, [text('A.')]], aliases: [] },
  [Y]: { list: [null], aliases: [] },
};

function open(content: JSONContent[], attrs: object = { versions }): Editor {
  editor?.destroy();
  editor = createEditor({ lang: 'en', content: { type: 'doc', attrs, content } });
  return editor;
}
const two = () => [para('1', text('First.', X), text(' Other.')), para('2', text('Second.'))];

/** The marked texts of the body, as `x:First.`. */
function refs(): string[] {
  const found: string[] = [];
  editor.state.doc.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name === 'sentenceRef') found.push(`${mark.attrs.id.slice(-1)}:${node.text}`);
    }
  });
  return found;
}
/** Copies or cuts the marked sentence and gives the clipboard HTML. */
function take(cut: boolean): string {
  const { view } = editor;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 7)));
  const { dom } = view.serializeForClipboard(view.state.selection.content());
  if (cut) view.dispatch(view.state.tr.deleteSelection());
  return dom.innerHTML;
}
function pasteAtEnd(html: string): void {
  const { view } = editor;
  view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)));
  view.pasteHTML(html, new Event('paste') as ClipboardEvent);
}
/** A real drop of the selection at the end. ProseMirror clears `dragging` before the paste hooks. */
function drop(init: MouseEventInit = {}): void {
  const { view } = editor;
  const slice = view.state.selection.content();
  view.dragging = { slice, move: !init.ctrlKey };
  const end = view.state.doc.content.size - 1;
  vi.spyOn(view, 'posAtCoords').mockReturnValue({ pos: end, inside: -1, affinity: 0 });
  const event = new MouseEvent('drop', { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, 'dataTransfer', { value: { getData: () => '' } });
  view.dom.dispatchEvent(event);
}

describe('typed text (D108)', () => {
  const type = (pos: number, value: string) =>
    editor.view.dispatch(editor.state.tr.insertText(value, pos));

  it('keeps the mark inside the sentence', () => {
    open(two());
    type(4, 'x');
    expect(refs()).toEqual(['x:Firxst.']);
  });

  it('does not take the mark at the end of the sentence', () => {
    open(two());
    type(7, ' More.');
    expect(editor.state.doc.firstChild!.textContent).toBe('First. More. Other.');
    expect(refs()).toEqual(['x:First.']);
  });
});

describe('the paste rule', () => {
  it('drops the mark of a copy', () => {
    open(two());
    pasteAtEnd(take(false));
    expect(refs()).toEqual(['x:First.']);
  });

  it('keeps the mark through a cut and paste', () => {
    open(two());
    pasteAtEnd(take(true));
    expect(editor.state.doc.lastChild!.textContent).toBe('Second.First.');
    expect(refs()).toEqual(['x:First.']);
  });

  it('keeps the mark through a drag move', () => {
    open(two());
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 7)));
    drop();
    expect(editor.state.doc.lastChild!.textContent).toBe('Second.First.');
    expect(refs()).toEqual(['x:First.']);
  });

  it('drops the mark of a drag copy', () => {
    open(two());
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, 1, 7)));
    drop({ ctrlKey: true });
    expect(editor.state.doc.lastChild!.textContent).toBe('Second.First.');
    expect(refs()).toEqual(['x:First.']);
  });

  it('keeps the outline link through a drag move of a block', () => {
    const linked = para('1', text('First.'));
    linked.attrs!.outlineItem = 'item0000000a';
    open([linked, para('2', text('Second.'))], {
      outline: [{ id: 'item0000000a', text: 'A.', level: 1, color: null, collapsed: false }],
    });
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, 0)));
    drop();
    expect(editor.state.doc.lastChild!.textContent).toBe('First.');
    expect(editor.state.doc.lastChild!.attrs.outlineItem).toBe('item0000000a');
  });

  it('drops the mark of a paste from another essay (D4)', () => {
    open(two());
    const html = take(false);
    open([para('3', text('New.'))], {});
    pasteAtEnd(html);
    expect(editor.state.doc.textContent).toBe('New.First.');
    expect(refs()).toEqual([]);
  });

  it('drops an id that is in the set-aside material', () => {
    open(two());
    const html = take(true);
    const entry: SetAsideEntry = {
      id: 'aside000000a',
      savedAt: 1,
      slice: { content: [para('9', text('First.', X))], openStart: 0, openEnd: 0 },
      origin: {
        blockId: null,
        offset: null,
        prevBlockId: null,
        nextBlockId: null,
        outlineItem: null,
      },
    };
    editor.view.dispatch(editor.state.tr.setDocAttribute('setAside', [entry]));
    pasteAtEnd(html);
    expect(refs()).toEqual([]);
  });
});

describe('the open-time cleanup', () => {
  const unused = 'sent0000000u';
  const aside = [
    { slice: { content: [text('Saved.', Y)], openStart: 0, openEnd: 0 } },
  ] as SetAsideEntry[];

  it('removes only the unused entries, with no undo step', () => {
    open(two(), { versions: { ...versions, [unused]: versions[X] }, setAside: aside });
    expect(Object.keys(editor.state.doc.attrs.versions)).toEqual([X, Y]);
    expect(editor.can().undo()).toBe(false);
  });

  it('empties the attribute when no entry stays', () => {
    open([para('1', text('A.'))], { versions });
    expect(editor.state.doc.attrs.versions).toBeNull();
  });
});
