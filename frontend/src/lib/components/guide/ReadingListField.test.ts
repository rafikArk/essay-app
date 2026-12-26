// The reading list field of step 3 (006 FR-022).
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ReadingListField from './ReadingListField.svelte';

const fake = vi.hoisted(() => ({ edit: vi.fn() }));
vi.mock('../../stores/guide', () => ({ editReadingList: fake.edit }));

let component: Record<string, unknown> | undefined;

function show(props: Partial<Record<string, unknown>> = {}): HTMLTextAreaElement {
  component = mount(ReadingListField, {
    target: document.body,
    props: { value: 'First book', lang: 'en', ...props },
  });
  flushSync();
  return document.querySelector('textarea')!;
}

function type(field: HTMLTextAreaElement, text: string): void {
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = '';
  vi.clearAllMocks();
});

describe('reading list field', () => {
  it('has a label and shows the stored list', () => {
    const field = show();
    expect(field.value).toBe('First book');
    expect(field.labels![0].textContent!.trim()).toBe('Reading list, one entry on each line');
  });

  it('uses the essay direction and the essay spell check', () => {
    const field = show({ lang: 'ar' });
    expect(field.dir).toBe('rtl');
    expect(field.lang).toBe('ar');
    expect(field.getAttribute('spellcheck')).toBe('true');
  });

  it('gives each change to the saver, with the line breaks', () => {
    type(show(), 'First book\nSecond book');
    expect(fake.edit).toHaveBeenLastCalledWith('First book\nSecond book');
  });

  it('removes pasted bidi controls', () => {
    const field = show();
    type(field, '\u202eSecond book');
    expect(field.value).toBe('Second book');
    expect(fake.edit).toHaveBeenLastCalledWith('Second book');
  });

  it('is view-only in the trash', () => {
    expect(show({ readOnly: true }).readOnly).toBe(true);
  });
});
