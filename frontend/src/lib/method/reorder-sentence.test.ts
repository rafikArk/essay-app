import type { Editor, JSONContent } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor } from '../editor/createEditor';
import type { EssayLang } from '../text/bidi';
import { sentencesOfBlock } from '../text/sentences';
import { moveSentence, sentenceUnits } from './reorder';
import { run } from './test-helpers';

let editor: Editor;
afterEach(() => editor?.destroy());

const X = 'sent0000000x';
const Y = 'sent0000000y';
const ref = (id: string) => ({ type: 'sentenceRef', attrs: { id } });
const bold = { type: 'bold' };
const link = { type: 'link', attrs: { href: 'https://example.org/' } };
const text = (value: string, ...marks: object[]): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks: marks as JSONContent['marks'] } : {}),
});
const footnote = (name: string): JSONContent => ({
  type: 'footnote',
  attrs: { id: `note0000000${name}`, text: 'Note.' },
});
const br: JSONContent = { type: 'hardBreak' };
const para = (...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  attrs: { id: 'block0000000a' },
  content,
});

function open(content: JSONContent[], lang: EssayLang = 'en', versions = {}, readOnly = false) {
  editor = createEditor({
    lang,
    readOnly,
    content: { type: 'doc', attrs: { versions }, content },
  });
  return editor;
}

/** The position of the first paragraph. */
function paraPos(): number {
  let found = -1;
  editor.state.doc.descendants((node, pos) => {
    if (found < 0 && node.type.name === 'paragraph') found = pos;
    return found < 0;
  });
  return found;
}
const block = (): ProseNode => editor.state.doc.nodeAt(paraPos())!;

/** Each inline node as its text and its marks: `One.[bold] ^a \n`. */
function inline(): string[] {
  const found: string[] = [];
  block().forEach((node) => {
    const marks = node.marks.map((m) => m.type.name).sort();
    const value = node.isText
      ? node.text!
      : node.type.name === 'footnote'
        ? `^${String(node.attrs.id).slice(-1)}`
        : '\\n';
    found.push(marks.length ? `${value}[${marks.join(',')}]` : value);
  });
  return found;
}
const flat = () => inline().join('|');

function move(from: number, to: number) {
  run(editor, moveSentence(editor.state, paraPos(), from, to));
  return flat();
}

describe('moveSentence', () => {
  it('moves a sentence to each index with one space between sentences', () => {
    const cases: [number, number, string][] = [
      [0, 1, 'Two. One. Three.'],
      [0, 2, 'Two. Three. One.'],
      [2, 0, 'Three. One. Two.'],
      [1, 2, 'One. Three. Two.'],
    ];
    for (const [from, to, expected] of cases) {
      open([para(text('One. Two. Three.'))]);
      expect(move(from, to)).toBe(expected);
      editor.destroy();
    }
  });

  it('makes one space from the white space between moved sentences only', () => {
    open([para(text('One.   Two.  Three.'))]);
    expect(move(0, 1)).toBe('Two. One.  Three.');
  });

  it('keeps marks and links with their sentence', () => {
    open([para(text('One', bold), text(' here. '), text('Two', link), text(' here.'))]);
    expect(move(0, 1)).toBe('Two[link]| here. |One[bold]| here.');
  });

  it('keeps a mark on the space when both neighbors have it', () => {
    open([para(text('One. Two.', bold))]);
    expect(move(0, 1)).toBe('Two. One.[bold]');
  });

  it('keeps a footnote directly after the end mark with its sentence', () => {
    open([para(text('One.'), footnote('a'), text(' Two.'), footnote('b'))]);
    expect(move(1, 0)).toBe('Two.|^b| One.|^a');
  });

  it('keeps sentenceRef and versions with the sentence', () => {
    const versions = { [X]: { list: [null, [text('Uno.')]], aliases: [] } };
    open([para(text('One.', ref(X)), text(' Two.'))], 'en', versions);
    expect(move(0, 1)).toBe('Two. |One.[sentenceRef]');
    expect(block().lastChild!.marks[0].attrs.id).toBe(X);
    expect(editor.state.doc.attrs.versions).toEqual(versions);
  });

  it('moves a chosen version of two sentences as one unit (D108, D109)', () => {
    open([para(text('One. '), text('Two. Three.', ref(Y)), text(' Four.'))]);
    expect(sentenceUnits(block(), 'en')).toHaveLength(3);
    expect(move(1, 0)).toBe('Two. Three.[sentenceRef]| One. Four.');
  });

  it('keeps a hard break at its place between two sentences', () => {
    open([para(text('One.'), br, text('Two. Three.'))]);
    expect(move(0, 1)).toBe('Two.|\\n|One. Three.');
    expect(sentencesOfBlock(block(), 'en')).toHaveLength(3);
  });

  it('keeps a hard break that is inside a sentence', () => {
    open([para(text('One'), br, text('line. Two.'))]);
    expect(move(1, 0)).toBe('Two. One|\\n|line.');
  });

  it('keeps text that is in no sentence at its place', () => {
    open([para(text('... One. Two. ...'))]);
    expect(move(0, 1)).toBe('... Two. One. ...');
  });

  it('moves Arabic sentences', () => {
    open([para(text('هل جاء؟ نعم.'), footnote('a'), text(' ثم ذهب.'))], 'ar');
    expect(move(2, 0)).toBe('ثم ذهب. هل جاء؟ نعم.|^a');
  });

  it('works in a list item and in a quote', () => {
    const wrappers: ((p: JSONContent) => JSONContent)[] = [
      (p) => ({ type: 'bulletList', content: [{ type: 'listItem', content: [p] }] }),
      (p) => ({ type: 'blockquote', content: [p] }),
    ];
    for (const wrap of wrappers) {
      open([wrap(para(text('One. Two.')))]);
      expect(move(1, 0)).toBe('Two. One.');
      editor.destroy();
    }
  });

  it('restores the paragraph with one undo', () => {
    open([para(text('One.'), footnote('a'), br, text('Two.', bold))]);
    const before = editor.state.doc;
    move(0, 1);
    editor.commands.undo();
    expect(editor.state.doc.eq(before)).toBe(true);
  });

  it('gives null when nothing moves', () => {
    open([para(text('One. Two.'))]);
    const at = paraPos();
    for (const [from, to] of [[0, 0], [-1, 0], [0, 2], [2, 0], [0, 0.5]]) {
      expect(moveSentence(editor.state, at, from, to)).toBeNull();
    }
    expect(moveSentence(editor.state, editor.state.doc.content.size, 0, 1)).toBeNull();
  });

  it('gives null when not editable', () => {
    open([para(text('One. Two.'))], 'en', {}, true);
    expect(moveSentence(editor.state, paraPos(), 0, 1)).toBeNull();
  });
});
