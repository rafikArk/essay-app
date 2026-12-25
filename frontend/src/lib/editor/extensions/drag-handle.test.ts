import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor, setEssayLang } from '../createEditor';
import { blockStart, blockStartX } from './drag-handle';

let editor: Editor | undefined;
afterEach(() => editor?.destroy());

const rects = { reference: { x: 100, width: 400 }, floating: { width: 16 } };

describe('drag handle (FR-026)', () => {
  it('is at the left of a left-to-right block', () => {
    expect(blockStartX('ltr', rects)).toBe(84);
  });

  it('is at the right of a right-to-left block', () => {
    expect(blockStartX('rtl', rects)).toBe(500);
  });

  it('adds one handle that is not visible before a hover', () => {
    const element = document.createElement('div');
    editor = createEditor({ element, lang: 'en' });
    setEssayLang(editor, 'ar');
    const handles = element.querySelectorAll<HTMLElement>('.drag-handle');
    expect(handles).toHaveLength(1);
    expect(handles[0].style.visibility).toBe('hidden');
    // The position step reads the direction of this editor.
    const elements = { floating: handles[0] };
    expect(blockStart.fn({ rects, elements })).toEqual({ x: 500 });
    setEssayLang(editor, 'en');
    expect(blockStart.fn({ rects, elements })).toEqual({ x: 84 });
  });
});
