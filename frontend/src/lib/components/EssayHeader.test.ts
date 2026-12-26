import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setWindowTitle } from '../api';
import { setLanguage } from '../i18n';
import EssayHeader from './EssayHeader.svelte';
import source from './EssayHeader.svelte?raw';

vi.mock('../api', () => ({ setWindowTitle: vi.fn(async () => {}) }));

let header: ReturnType<typeof mount> | undefined;

function show(lang: 'en' | 'ar', title = '', readOnly = false) {
  const onchange = vi.fn();
  const target = document.createElement('div');
  const onenter = vi.fn();
  const props = { title, topic: '', lang, readOnly, onchange, onenter };
  header = mount(EssayHeader, { target: document.body.appendChild(target), props });
  flushSync();
  const [titleInput, topicInput] = target.querySelectorAll('textarea');
  return {
    target,
    titleInput,
    topicInput,
    select: target.querySelector('select')!,
    onchange,
    onenter,
  };
}

function type(input: HTMLTextAreaElement, text: string) {
  input.value = text;
  input.setSelectionRange(text.length, text.length);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  flushSync();
}

function press(input: HTMLTextAreaElement, data: string) {
  const event = new InputEvent('beforeinput', {
    data,
    inputType: 'insertText',
    cancelable: true,
    bubbles: true,
  });
  input.dispatchEvent(event);
  flushSync();
  return event;
}

describe('EssayHeader', () => {
  beforeEach(() => setLanguage('en'));
  afterEach(() => {
    if (header) unmount(header);
    header = undefined;
    document.body.innerHTML = '';
    vi.clearAllMocks();
  });

  it('asks the topic as a question (FR-018, FR-019)', () => {
    const { topicInput, onchange } = show('en');
    expect(topicInput.getAttribute('aria-label')).toMatch(/question.*\?$/);
    type(topicInput, 'No question mark');
    expect(onchange).toHaveBeenCalledWith({ topic: 'No question mark' });
  });

  it.each([
    ['en', 'ltr'],
    ['ar', 'rtl'],
  ] as const)('gives the %s fields the direction and language (FR-021)', (lang, dir) => {
    const { titleInput, topicInput } = show(lang);
    for (const input of [titleInput, topicInput]) {
      expect(input.dir).toBe(dir);
      expect(input.lang).toBe(lang);
    }
  });

  it.each([
    ['en', 'ar'],
    ['ar', 'en'],
  ] as const)('keeps the %s direction of a placeholder in an %s essay', (ui, lang) => {
    setLanguage(ui);
    const { titleInput, topicInput } = show(lang);
    // U+2068 and U+2069 isolate the interface text from the direction of the field.
    for (const input of [titleInput, topicInput]) {
      expect(input.placeholder).toBe(`\u2068${input.getAttribute('aria-label')}\u2069`);
    }
  });

  it('changes the essay language', () => {
    const { select, onchange } = show('en');
    select.value = 'ar';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onchange).toHaveBeenCalledWith({ lang: 'ar' });
  });

  it.each([
    ['en', '“', '”'],
    ['ar', '«', '»'],
  ] as const)('puts smart quotes for %s', (lang, open, close) => {
    const { titleInput, onchange } = show(lang);
    expect(press(titleInput, '"').defaultPrevented).toBe(true);
    expect(titleInput.value).toBe(open);
    type(titleInput, `${open}word`);
    press(titleInput, '"');
    expect(titleInput.value).toBe(`${open}word${close}`);
    expect(onchange).toHaveBeenLastCalledWith({ title: `${open}word${close}` });
  });

  it('removes bidi controls (FR-033)', () => {
    const { titleInput, onchange } = show('en');
    type(titleInput, 'a\u202Eb\u2067');
    expect(titleInput.value).toBe('ab');
    expect(onchange).toHaveBeenLastCalledWith({ title: 'ab' });
  });

  function enter(field: HTMLTextAreaElement, isComposing = false) {
    const init = { key: 'Enter', isComposing, bubbles: true, cancelable: true };
    const event = new KeyboardEvent('keydown', init);
    field.dispatchEvent(event);
    flushSync();
    return event;
  }

  it('moves the focus on Enter and adds no break', () => {
    const { titleInput, topicInput, onenter } = show('en');
    expect(titleInput.rows).toBe(1);
    expect(enter(titleInput).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(topicInput);
    expect(onenter).not.toHaveBeenCalled();
    expect(enter(topicInput).defaultPrevented).toBe(true);
    expect(onenter).toHaveBeenCalledOnce();
  });

  it('keeps Enter for an input method', () => {
    const { titleInput } = show('en');
    expect(enter(titleInput, true).defaultPrevented).toBe(false);
  });

  it('changes pasted breaks to spaces', () => {
    const { topicInput, onchange } = show('en');
    type(topicInput, 'one\r\ntwo\nthree\u2028four');
    expect(topicInput.value).toBe('one two three four');
    expect(onchange).toHaveBeenLastCalledWith({ topic: 'one two three four' });
  });

  it('hides an empty topic in a read-only essay (P26)', () => {
    const { target } = show('en', 'A title', true);
    expect(target.querySelector('textarea.title')).not.toBeNull();
    expect(target.querySelector('textarea.topic')).toBeNull();
  });

  it('puts the essay title in the window title', () => {
    const { titleInput } = show('en');
    expect(setWindowTitle).toHaveBeenLastCalledWith('essayApp');
    type(titleInput, 'My essay');
    expect(setWindowTitle).toHaveBeenLastCalledWith('My essay');
  });

  // T062a: the essay language always sets the field direction (FR-021, FR-031 scope).
  it('uses native fields with unicode-bidi isolate and no quoted-term isolation', () => {
    const { target, titleInput } = show('ar');
    type(titleInput, 'قال «Hello»');
    expect(target.querySelector('bdi, [contenteditable]')).toBeNull();
    expect(source).toMatch(/unicode-bidi: isolate;/);
    expect(source).not.toMatch(/plaintext|findBidiSpans/);
  });
});
