import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import type { EssayLang } from '../../text/bidi';
import { createEditor, setEssayLang } from '../createEditor';
import { press, type } from './test-helpers';

let editor: Editor;
afterEach(() => editor.destroy());

const open = (lang: EssayLang) => (editor = createEditor({ lang }));
const undo = () => press(editor, 'z', { ctrlKey: true });

describe('smart typography', () => {
  it.each<[EssayLang, string, string]>([
    ['en', `"a 'b' c"`, '“a ‘b’ c”'],
    ['en', "don't", 'don’t'],
    ['en', 'a -- b', 'a — b'],
    ['ar', 'قال "نعم"', 'قال «نعم»'],
    ['ar', "'a'", "'a'"],
    ['ar', 'أ -- ب', 'أ — ب'],
  ])('in %s turns %j into %j', (lang, typed, shown) => {
    open(lang);
    type(editor, typed);
    expect(editor.getText()).toBe(shown);
  });

  it('follows a change of the essay language', () => {
    open('en');
    setEssayLang(editor, 'ar');
    type(editor, '"');
    expect(editor.getText()).toBe('«');
  });

  it.each([
    ['say "', 'say “'],
    ["say '", 'say ‘'],
    ['a --', 'a —'],
  ])('one Mod-Z returns the typed characters of %j (FR-028)', (typed, shown) => {
    open('en');
    type(editor, typed);
    expect(editor.getText()).toBe(shown);
    undo();
    expect(editor.getText()).toBe(typed);
  });

  it.each(['say "', 'a --'])('one Backspace returns the typed characters of %j', (typed) => {
    open('en');
    type(editor, typed);
    press(editor, 'Backspace');
    expect(editor.getText()).toBe(typed);
  });

  it('keeps the replacement when text follows, and undoes that text first', () => {
    open('en');
    type(editor, '"ab');
    undo();
    expect(editor.getText()).toBe('“');
  });

  it('does not restore after the caret moves', () => {
    open('en');
    type(editor, 'a"');
    editor.commands.setTextSelection(1);
    editor.commands.setTextSelection(3);
    press(editor, 'Backspace');
    expect(editor.getText()).not.toContain('"');
  });

  it('closes a quote after a footnote and opens it after a line break', () => {
    open('en');
    editor.commands.insertContent({ type: 'footnote', attrs: { id: 'a', text: '' } });
    type(editor, '"');
    editor.commands.setHardBreak();
    type(editor, '"');
    expect(editor.getText()).toBe('”\n“');
  });
});
