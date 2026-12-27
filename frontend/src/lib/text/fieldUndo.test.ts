import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { guardFieldUndo } from './fieldUndo';

let off: () => void;
let field: HTMLTextAreaElement;
let saved: string;

beforeEach(() => {
  off = guardFieldUndo(window);
  field = document.createElement('textarea');
  field.addEventListener('input', () => (saved = field.value));
  document.body.append(field);
});

afterEach(() => {
  off();
  document.body.innerHTML = '';
});

function edit(value: string, inputType: string, data: string | null = null): void {
  field.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, inputType, data }));
  field.value = value;
  field.setSelectionRange(value.length, value.length);
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data }));
}

const type = (text: string) => {
  for (const ch of text) edit(field.value + ch, 'insertText', ch);
};
const backspace = () => edit(field.value.slice(0, -1), 'deleteContentBackward');

function press(key: string, shift = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    code: `Key${key.toUpperCase()}`,
    ctrlKey: true,
    shiftKey: shift,
    bubbles: true,
    cancelable: true,
  });
  field.dispatchEvent(event);
  return event;
}

describe('guardFieldUndo (008 T048)', () => {
  it('restores deleted text, then removes the typed text', () => {
    type('abc');
    backspace();
    backspace();
    press('z');
    expect(field.value).toBe('abc');
    expect(saved).toBe('abc');
    press('z');
    expect(field.value).toBe('');
  });

  it('redoes with Ctrl+Shift+Z and with Ctrl+Y', () => {
    type('ab');
    backspace();
    press('z');
    press('z');
    press('z', true);
    expect(field.value).toBe('ab');
    press('y');
    expect(field.value).toBe('a');
    expect(saved).toBe('a');
  });

  it('starts a new step at a space', () => {
    type('one two');
    press('z');
    expect(field.value).toBe('one');
  });

  it('restores one Arabic mark for each step', () => {
    type('\u062F\u0651\u064E');
    backspace();
    backspace();
    press('z');
    expect(field.value).toBe('\u062F\u0651');
    press('z');
    expect(field.value).toBe('\u062F\u0651\u064E');
  });

  it('drops the steps when the app sets a new text', () => {
    type('ab');
    field.value = 'other';
    expect(press('z').defaultPrevented).toBe(true);
    expect(field.value).toBe('other');
  });

  it('leaves a key that another handler used', () => {
    type('ab');
    field.addEventListener('keydown', (event) => event.preventDefault());
    press('z');
    expect(field.value).toBe('ab');
  });

  it('leaves the essay editor', () => {
    const editor = document.createElement('div');
    editor.contentEditable = 'true';
    document.body.append(editor);
    const event = new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });
});
