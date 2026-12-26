import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, test } from 'vitest';
import ReorderRow from './ReorderRow.svelte';

let component: object;

const show = (props: Partial<Parameters<typeof ReorderRow>[1]>) => {
  component = mount(ReorderRow, {
    target: document.body,
    props: { text: 'One.', lang: 'en', ...props },
  });
  flushSync();
};
const row = () => document.querySelector<HTMLElement>('.reorder-row')!;

afterEach(() => {
  void unmount(component);
  document.body.innerHTML = '';
});

describe('ReorderRow', () => {
  test('puts the grip first, and the text in its own direction', () => {
    show({ text: 'المدن.', lang: 'ar', label: 'البند' });
    expect(row().firstElementChild!.className).toContain('grip');
    const text = row().querySelector('.text')!;
    expect(text.getAttribute('dir')).toBe('rtl');
    expect(text.textContent).toBe('المدن.');
    expect(row().querySelector('.label')!.textContent).toBe('البند');
  });

  test('has no note marker without the prop', () => {
    show({});
    expect(row().textContent).not.toContain('Has notes');
  });

  test('shows the note marker and the selection', () => {
    show({ noted: true, selected: true });
    expect(row().textContent).toContain('Has notes');
    expect(row().querySelector('button')!.getAttribute('aria-current')).toBe('true');
  });

  test('has no grip in a view-only essay', () => {
    show({ readOnly: true });
    expect(row().querySelector('.grip svg')).toBeNull();
  });
});
