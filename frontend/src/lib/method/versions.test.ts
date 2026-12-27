import type { Editor, JSONContent } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor } from '../editor/createEditor';
import { blockStart, moveBlockUp } from '../editor/extensions/test-helpers';
import type { EssayLang } from '../text/bidi';
import { sentencesOfBlock } from '../text/sentences';
import {
  addVersion,
  chooseVersion,
  deleteVersion,
  editVersion,
  ensureSentenceId,
  mergeSentenceIds,
} from './commands';
import { sentenceAt, sentenceIds } from './query';
import { run } from './test-helpers';
import type { Versions } from './types';

let editor: Editor;
afterEach(() => editor?.destroy());

const X = 'sent0000000x';
const Y = 'sent0000000y';

const text = (value: string, ...marks: JSONContent['marks'] & object): JSONContent => ({
  type: 'text',
  text: value,
  ...(marks.length ? { marks } : {}),
});
const ref = (id: string) => ({ type: 'sentenceRef', attrs: { id } });
const link = (href: string) => ({ type: 'link', attrs: { href } });
const footnote = (id: string): JSONContent => ({
  type: 'footnote',
  attrs: { id, text: 'Note.' },
});
const para = (name: string, ...content: JSONContent[]): JSONContent => ({
  type: 'paragraph',
  attrs: { id: `block0000000${name}` },
  content,
});
const entry = (...list: (string | null)[]) => ({
  list: list.map((value) => (value === null ? null : [text(value)])),
  aliases: [] as string[],
});

function open(
  content: JSONContent[],
  versions: Versions | null = null,
  lang: EssayLang = 'en',
  readOnly = false,
): Editor {
  editor = createEditor({
    lang,
    readOnly,
    content: { type: 'doc', attrs: { versions }, content },
  });
  return editor;
}

const versions = () => editor.state.doc.attrs.versions as Versions;
/** The slots of an entry as plain texts. */
const slots = (id: string) =>
  versions()[id].list.map((slot) => slot && slot.map((node) => node.text ?? '\n').join(''));
const body = () => editor.state.doc.textContent;
/** The text with the mark `id`. */
function marked(id: string): string {
  let found = '';
  editor.state.doc.descendants((node) => {
    if (node.marks.some((m) => m.type.name === 'sentenceRef' && m.attrs.id === id)) {
      found += node.text ?? `<${node.type.name}>`;
    }
  });
  return found;
}
const sentence = (index: number, lang: EssayLang = 'en') =>
  sentencesOfBlock(editor.state.doc.child(0), lang)[index];
const at = (pos: number) => {
  editor.commands.setTextSelection(pos);
  return sentenceAt(editor.state)!;
};

const SAMPLES = {
  en: ['The cat sat. ', 'It slept.', 'The cat rested.'],
  ar: ['جلس القط. ', 'ثم نام.', 'استراح القط.'],
} as const;

describe.each(['en', 'ar'] as const)('version commands (%s)', (lang) => {
  const [first, second, other] = SAMPLES[lang];
  const one = first.trim();

  it('gives a sentence an id and an entry, in one undo step', () => {
    open([para('1', text(first + second))], null, lang);
    const tr = ensureSentenceId(editor.state, 0, sentence(0, lang))!;
    const id = tr.getMeta('sentenceId') as string;
    run(editor, tr);
    expect(id).toMatch(/^[0-9a-z]{12}$/);
    expect(marked(id)).toBe(one);
    expect(versions()[id]).toEqual({ list: [null], aliases: [] });
    expect(at(2).id).toBe(id);
    expect(ensureSentenceId(editor.state, 0, sentence(0, lang))).toBeNull();
    editor.commands.undo();
    expect(marked(id)).toBe('');
    expect(versions()).toBeNull();
  });

  it('adds, edits, chooses, and deletes versions, with one undo step each', () => {
    open([para('1', text(one, ref(X)), text(` ${second}`))], { [X]: entry(null) }, lang);
    run(editor, addVersion(editor.state, X, 0, [text(other)]));
    expect(slots(X)).toEqual([null, other]);
    run(editor, addVersion(editor.state, X, -1, [text('A.')]));
    expect(slots(X)).toEqual(['A.', null, other]);
    run(editor, editVersion(editor.state, X, 0, [text('B.')]));
    expect(slots(X)).toEqual(['B.', null, other]);
    run(editor, chooseVersion(editor.state, X, 2)!.tr);
    expect(body()).toBe(`${other} ${second}`);
    expect(marked(X)).toBe(other);
    expect(slots(X)).toEqual(['B.', one, null]);
    run(editor, deleteVersion(editor.state, X, 0));
    expect(slots(X)).toEqual([one, null]);

    editor.commands.undo();
    expect(slots(X)).toEqual(['B.', one, null]);
    editor.commands.undo();
    expect(body()).toBe(`${one} ${second}`);
    expect(slots(X)).toEqual(['B.', null, other]);
    editor.commands.undo();
    expect(slots(X)).toEqual(['A.', null, other]);
    editor.commands.undo();
    expect(slots(X)).toEqual([null, other]);
    editor.commands.undo();
    expect(slots(X)).toEqual([null]);
  });

  it('changes the body for an edit of the chosen slot, and adds no version', () => {
    open([para('1', text(one, ref(X)), text(` ${second}`))], { [X]: entry(null, 'A.') }, lang);
    run(editor, editVersion(editor.state, X, 0, [text(`${other} `)]));
    expect(body()).toBe(`${other} ${second}`);
    expect(marked(X)).toBe(other);
    expect(slots(X)).toEqual([null, 'A.']);
  });

  it('gives null when the essay is not editable', () => {
    const content = [para('1', text(one, ref(X)), text(` ${second}`))];
    open(content, { [X]: entry(null, 'A.'), [Y]: entry(null) }, lang, true);
    const { state } = editor;
    expect(ensureSentenceId(state, 0, sentence(1, lang))).toBeNull();
    expect(addVersion(state, X, 0, [])).toBeNull();
    expect(editVersion(state, X, 1, [])).toBeNull();
    expect(deleteVersion(state, X, 1)).toBeNull();
    expect(chooseVersion(state, X, 1)).toBeNull();
    expect(mergeSentenceIds(state, [X, Y])).toBeNull();
  });
});

describe('an edit of one field', () => {
  const start = () =>
    open([para('1', text('The cat.', ref(X)), text(' Next one.'))], {
      [X]: entry(null),
    });

  it('is one undo step, and never takes the next sentence', () => {
    start();
    // With no end mark, the field text and the next sentence are one sentence.
    const first = editVersion(editor.state, X, 0, [text('The dog')])!;
    run(editor, first);
    run(editor, editVersion(editor.state, X, 0, [text('The dog ran')], first));
    run(editor, editVersion(editor.state, X, 0, [text('The dog ran. Far.')], first));
    expect(body()).toBe('The dog ran. Far. Next one.');
    expect(marked(X)).toBe('The dog ran. Far.');
    editor.commands.undo();
    expect(body()).toBe('The cat. Next one.');
  });

  it('is one undo step for a stored slot too', () => {
    start();
    run(editor, addVersion(editor.state, X, 0, []));
    const first = editVersion(editor.state, X, 1, [text('A')])!;
    run(editor, first);
    run(editor, editVersion(editor.state, X, 1, [text('AB')], first));
    editor.commands.undo();
    expect(slots(X)).toEqual([null, '']);
  });
});

describe.each(['en', 'ar'] as const)('a version with two sentences (D108, %s)', (lang) => {
  const [first, second, other] = SAMPLES[lang];
  const two = first + second;
  const start = () =>
    open(
      [para('1', text(first.trim(), ref(X)), text(` ${second}`))],
      { [X]: { list: [null, [text(two)], [text(other)]], aliases: [] } },
      lang,
    );

  it('replaces all marked text at the next choice', () => {
    start();
    run(editor, chooseVersion(editor.state, X, 1)!.tr);
    expect(marked(X)).toBe(two);
    run(editor, chooseVersion(editor.state, X, 2)!.tr);
    expect(body()).toBe(`${other} ${second}`);
    expect(marked(X)).toBe(other);
    expect(slots(X)).toEqual([first.trim(), two, null]);
  });

  it('gives the id and all the marked text at the second sentence (D109)', () => {
    start();
    run(editor, chooseVersion(editor.state, X, 1)!.tr);
    const whole = { from: 0, to: two.length };
    const inFirst = at(2);
    const inSecond = at(1 + first.length + 1);
    expect(inFirst).toMatchObject({ id: X, index: 0, range: whole });
    expect(inSecond).toMatchObject({ id: X, index: 1, range: whole });
    expect(sentenceIds(editor.state.doc, 0, sentence(1, lang), lang)).toEqual([X]);
    expect(ensureSentenceId(editor.state, 0, sentence(1, lang))).toBeNull();
    // The sentence after the version has no id.
    const after = at(1 + two.length + 2);
    expect(after.id).toBeNull();
    expect(after.range).toEqual(sentence(2, lang));
  });

  it('replaces all marked text at an edit of the chosen slot', () => {
    start();
    run(editor, chooseVersion(editor.state, X, 1)!.tr);
    run(editor, editVersion(editor.state, X, 1, [text(other)]));
    expect(body()).toBe(`${other} ${second}`);
  });
});

describe.each(['en', 'ar'] as const)('Enter inside a chosen version (D110, %s)', (lang) => {
  const [first, second, other] = SAMPLES[lang];
  const two = first + second;
  const cut = 1 + first.length;
  const start = (content: JSONContent[] = [para('1', text(two, ref(X)))]) =>
    open(content, { [X]: entry(null, other) }, lang);
  const enter = (pos: number) => {
    editor.commands.setTextSelection(pos);
    editor.commands.keyboardShortcut('Enter');
  };
  const paragraphTexts = () => {
    const found: string[] = [];
    editor.state.doc.descendants((node) => {
      if (node.type.name === 'paragraph') found.push(node.textContent);
    });
    return found;
  };

  it('keeps the mark in the first paragraph only', () => {
    start();
    enter(cut);
    expect(paragraphTexts()).toEqual([first, second]);
    expect(marked(X)).toBe(first);
    run(editor, chooseVersion(editor.state, X, 1)!.tr);
    // The space at the cut is not a part of the version.
    expect(paragraphTexts()).toEqual([`${other} `, second]);
    expect(marked(X)).toBe(other);
  });

  it('is one undo step, and redo gives the same marks', () => {
    start();
    enter(cut);
    editor.commands.undo();
    expect(paragraphTexts()).toEqual([two]);
    expect(marked(X)).toBe(two);
    editor.commands.redo();
    expect(marked(X)).toBe(first);
  });

  it('keeps the mark of the whole version after Enter at its start', () => {
    start();
    enter(1);
    expect(paragraphTexts()).toEqual(['', two]);
    expect(marked(X)).toBe(two);
  });

  it('does the same in a list item', () => {
    const item = {
      type: 'listItem',
      content: [para('1', text(two, ref(X)))],
    };
    start([{ type: 'bulletList', content: [item] }]);
    enter(cut + 2);
    // The editor adds an empty paragraph after a list.
    expect(paragraphTexts()).toEqual([first, second, '']);
    expect(marked(X)).toBe(first);
  });
});

describe('commands that do not apply', () => {
  it('gives null for a missing entry, a bad slot, and the chosen slot', () => {
    open([para('1', text('One.', ref(X)))], { [X]: entry(null, '') });
    const { state } = editor;
    expect(addVersion(state, Y, 0, [])).toBeNull();
    expect(addVersion(state, X, 2, [])).toBeNull();
    expect(editVersion(state, X, 2, [])).toBeNull();
    expect(deleteVersion(state, X, 0)).toBeNull();
    expect(deleteVersion(state, X, 5)).toBeNull();
    expect(chooseVersion(state, X, 0)).toBeNull();
  });

  it('does not delete the sentence with empty content', () => {
    open([para('1', text('One.', ref(X)))], { [X]: entry(null, '') });
    expect(chooseVersion(editor.state, X, 1)).toBeNull();
    expect(editVersion(editor.state, X, 0, [])).toBeNull();
  });

  it('gives null for the body slot of a sentence that is not in the text', () => {
    open([para('1', text('One.'))]);
    editor.commands.command(({ tr }) => {
      tr.setDocAttribute('versions', { [X]: entry(null, 'A.') });
      return true;
    });
    expect(chooseVersion(editor.state, X, 1)).toBeNull();
    expect(editVersion(editor.state, X, 0, [text('B.')])).toBeNull();
    expect(editVersion(editor.state, X, 1, [text('B.')])).not.toBeNull();
  });
});

describe('version content', () => {
  it('has no footnote, no sentenceRef, and no bidi control', () => {
    open([para('1', text('One.', ref(X)))], { [X]: entry(null) });
    const content = [
      text('\u200fTwo\u202e', ref(Y), { type: 'bold' }),
      footnote('note0000000a'),
      { type: 'hardBreak' },
      text('\u2066'),
    ];
    run(editor, addVersion(editor.state, X, 0, content));
    expect(versions()[X].list[1]).toEqual([
      { type: 'text', text: 'Two', marks: [{ type: 'bold' }] },
      { type: 'hardBreak' },
    ]);
    run(editor, editVersion(editor.state, X, 0, [text('Th\u200eree.', { type: 'italic' })]));
    expect(body()).toBe('Three.');
  });
});

describe('footnotes and links', () => {
  const content = () => [
    para(
      '1',
      text('The ', ref(X)),
      text('cat', ref(X), link('https://a.example')),
      footnote('note0000000a'),
      text(' sat.', ref(X)),
      text(' Next.'),
    ),
  ];
  const nodes = () =>
    editor.state.doc
      .child(0)
      .content.content.map((node) => node.text ?? node.attrs.id)
      .join('|');

  it('keeps the footnote before the end mark and the link in the earlier version', () => {
    open(content(), { [X]: entry(null, 'A dog sat.') });
    const result = chooseVersion(editor.state, X, 1)!;
    expect(result.notice).toEqual(['footnotesMoved', 'linkKept']);
    run(editor, result.tr);
    expect(nodes()).toBe('A dog sat|note0000000a|.| Next.');
    expect(marked(X)).toBe('A dog sat<footnote>.');
    expect(versions()[X].list[0]).toEqual([
      text('The '),
      text('cat', expect.objectContaining({ type: 'link' })),
      text(' sat.'),
    ]);
  });

  it('gives no notice with no footnote and the same link', () => {
    open([para('1', text('One.', ref(X), link('https://a.example')))], {
      [X]: {
        list: [null, [text('Two.', link('https://a.example'))]],
        aliases: [],
      },
    });
    expect(chooseVersion(editor.state, X, 1)!.notice).toBeNull();
  });

  it('keeps the footnotes in an edit of the chosen slot', () => {
    open(content(), { [X]: entry(null) });
    run(editor, editVersion(editor.state, X, 0, [text('A dog ran.')]));
    expect(nodes()).toBe('A dog ran|note0000000a|.| Next.');
  });

  it('keeps the place of a footnote that the edit holds, and adds none', () => {
    open(content(), { [X]: entry(null) });
    const edit = [
      text('A '),
      footnote('note0000000a'),
      text('dog.'),
      footnote('note0000000z'),
      footnote('note0000000a'),
    ];
    run(editor, editVersion(editor.state, X, 0, edit));
    expect(nodes()).toBe('A |note0000000a|dog.| Next.');
    // The footnote of the body keeps its text.
    expect(editor.state.doc.child(0).child(1).attrs.text).toBe('Note.');
  });
});

describe('join, split, and move', () => {
  it('merges the ids of a joined sentence and keeps all versions', () => {
    open([para('1', text('One,', ref(X)), text(' and '), text('two.', ref(Y)))], {
      [X]: entry('A.', null),
      [Y]: { list: [null, [text('B.')]], aliases: ['sent0000000z'] },
    });
    expect(sentenceIds(editor.state.doc, 0, sentence(0), 'en')).toEqual([X, Y]);
    run(editor, mergeSentenceIds(editor.state, [X, Y]));
    expect(marked(X)).toBe('One, and two.');
    expect(marked(Y)).toBe('');
    expect(slots(X)).toEqual(['A.', null, 'B.']);
    expect(versions()[X].aliases).toEqual([Y, 'sent0000000z']);
    expect(versions()[Y]).toBeUndefined();
    expect(mergeSentenceIds(editor.state, [X])).toBeNull();
    editor.commands.undo();
    expect(marked(Y)).toBe('two.');
    expect(Object.keys(versions())).toEqual([X, Y]);
  });

  it('keeps both parts of a split sentence in the version (D109)', () => {
    open([para('1', text('The cat sat and it slept.', ref(X)))], {
      [X]: entry(null, 'A.'),
    });
    const from = blockStart(editor, 0) + 'The cat sat'.length;
    editor.view.dispatch(editor.state.tr.insertText('. It', from, from + ' and it'.length));
    expect(at(2).id).toBe(X);
    expect(at(from + 4).id).toBe(X);
    expect(ensureSentenceId(editor.state, 0, sentence(1))).toBeNull();
    run(editor, chooseVersion(editor.state, X, 1)!.tr);
    expect(body()).toBe('A.');
  });

  it('keeps all marked text of a joined version with two sentences (D108)', () => {
    open([para('1', text('One,', ref(X)), text(' and '), text('two. Three.', ref(Y)))], {
      [X]: entry(null),
      [Y]: entry(null, 'B.'),
    });
    run(editor, mergeSentenceIds(editor.state, [X, Y]));
    expect(marked(X)).toBe('One, and two. Three.');
  });

  it('keeps the versions through a block move', () => {
    open([para('1', text('First.')), para('2', text('Second.', ref(X)))], {
      [X]: entry(null, 'A.'),
    });
    moveBlockUp(editor, 1);
    expect(editor.state.doc.child(0).textContent).toBe('Second.');
    expect(at(2).id).toBe(X);
    expect(slots(X)).toEqual([null, 'A.']);
  });
});

describe('a sentence inside the text of another chosen version (SC-004)', () => {
  const inner = () =>
    open([para('a', text('Say ', ref(X)), text('Inner.', ref(Y)), text(' end.', ref(X)))], {
      [X]: entry(null, 'New.'),
      [Y]: { list: entry(null, 'Old.').list, aliases: [] },
    });

  it('keeps the versions of the inner sentence at a choice', () => {
    inner();
    run(editor, chooseVersion(editor.state, X, 1)!.tr);
    const versions = editor.state.doc.attrs.versions as Versions;
    expect(Object.keys(versions)).toEqual([X]);
    expect(versions[X].aliases).toEqual([Y]);
    const slots = versions[X].list.map((slot) => slot?.map((node) => node.text).join('') ?? null);
    expect(slots).toEqual(['Say Inner. end.', null, 'Old.']);
  });

  it('keeps them at an edit of the chosen version', () => {
    inner();
    run(editor, editVersion(editor.state, X, 0, [text('Changed.')]));
    const versions = editor.state.doc.attrs.versions as Versions;
    expect(versions[X]).toEqual({
      list: [...entry(null, 'New.', 'Old.').list],
      aliases: [Y],
    });
  });
});

describe('a merge of a sentence with set-aside text', () => {
  it('leaves no mark without an entry', () => {
    const aside = {
      id: 'aside000000a',
      savedAt: 1,
      slice: { content: [text('Moved.', ref(Y))], openStart: 0, openEnd: 0 },
      origin: {
        blockId: null,
        offset: null,
        prevBlockId: null,
        nextBlockId: null,
        outlineItem: null,
      },
    };
    editor = createEditor({
      lang: 'en',
      content: {
        type: 'doc',
        attrs: {
          versions: { [X]: entry(null), [Y]: entry(null, 'Old.') },
          setAside: [aside],
        },
        content: [para('a', text('One ', ref(X)), text('two.', ref(Y)))],
      },
    });
    run(editor, mergeSentenceIds(editor.state, [X, Y]));
    expect(editor.state.doc.attrs.setAside[0].slice.content).toEqual([text('Moved.')]);
  });
});
