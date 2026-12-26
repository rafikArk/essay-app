import type { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { createEditor, setEssayLang } from '../createEditor';
import { BLOCK_MENU, BlockDragHandle, blockStart, blockStartX, DRAG_TYPE } from './drag-handle';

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

  it('gives the drag some data, so that WebKitGTK does not cancel it', () => {
    const element = document.body.appendChild(document.createElement('div'));
    editor = createEditor({ element, lang: 'en' });
    // The plugin clears the data first, and then this listener adds data.
    const data = new Map<string, string>();
    const event = new Event('dragstart', { bubbles: true });
    Object.defineProperty(event, 'dataTransfer', {
      value: { setData: (type: string, value: string) => data.set(type, value) },
    });
    const handle = element.appendChild(document.createElement('div'));
    handle.className = 'drag-handle';
    handle.dispatchEvent(event);
    expect([...data.keys()]).toEqual([DRAG_TYPE]);
    element.remove();
  });

  it('asks for the item menu of its block on a click (002 FR-009)', () => {
    const element = document.body.appendChild(document.createElement('div'));
    editor = createEditor({ element, lang: 'en', content: '<p data-block-id="blockhovered">a</p>' });
    const asked: unknown[] = [];
    element.addEventListener(BLOCK_MENU, (event) => asked.push((event as CustomEvent).detail));
    const handle = element.querySelector<HTMLElement>('.drag-handle')!;
    BlockDragHandle.options.onNodeChange!({ editor, node: editor.state.doc.child(0) });
    handle.click();
    expect(asked).toEqual([editor.state.doc.child(0).attrs.id]);
    element.remove();
  });
});
