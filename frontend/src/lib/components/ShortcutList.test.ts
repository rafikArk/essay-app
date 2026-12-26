import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { displayKeys, shortcuts } from '../shortcuts';
import ShortcutList from './ShortcutList.svelte';

function open() {
  const onclose = vi.fn();
  const list = mount(ShortcutList, { target: document.body, props: { onclose } });
  flushSync();
  return { list, onclose };
}

const texts = (selector: string) =>
  [...document.querySelectorAll(selector)].map((node) => node.textContent!.trim());

describe('ShortcutList', () => {
  afterEach(() => {
    setLanguage('en');
    document.body.innerHTML = '';
  });

  it.each([
    ['en', en],
    ['ar', ar],
  ] as const)('shows the registry by area in %s', (lang, messages) => {
    setLanguage(lang);
    const { list } = open();
    expect(texts('h3')).toEqual(
      (['app', 'library', 'editor-text', 'editor-blocks', 'method-pane', 'rewrite'] as const).map(
        (area) => messages[`shortcuts.area.${area}`],
      ),
    );
    expect(texts('dt')).toEqual(shortcuts.map((entry) => messages[entry.label]));
    unmount(list);
  });

  it('shows each key in an LTR isolate', () => {
    setLanguage('ar');
    const { list } = open();
    const keys = [...document.querySelectorAll('dd bdi')];
    expect(keys.every((node) => node.getAttribute('dir') === 'ltr')).toBe(true);
    expect(keys.map((node) => node.textContent)).toEqual(
      shortcuts.flatMap((entry) => displayKeys(entry.keys).split(' ')),
    );
    unmount(list);
  });

  it('starts on the list, so that the arrow keys scroll it, and Tab reaches Close', () => {
    const { list, onclose } = open();
    const region = document.querySelector<HTMLElement>('[role="region"]')!;
    const close = document.querySelector<HTMLButtonElement>('dialog button')!;
    expect(document.activeElement).toBe(region);
    close.focus();
    close.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
    );
    expect(document.activeElement).toBe(region);
    close.click();
    expect(onclose).toHaveBeenCalledOnce();
    unmount(list);
  });
});
