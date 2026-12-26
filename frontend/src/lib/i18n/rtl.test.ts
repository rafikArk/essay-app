import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Settings from '../components/Settings.svelte';
import Editor from '../editor/Editor.svelte';
import { setLanguage } from './index';

const state = vi.hoisted(() => ({ calls: [] as unknown[] }));

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/app/App', () => ({
  Info: async () => ({ version: '1.2.3', libraryPath: '/data/library.db' }),
}));
vi.mock('../../../wailsjs/go/settings/Service', () => ({
  Update: async (patch: unknown) => {
    state.calls.push(patch);
    return { resolvedLanguage: 'ar', language: 'ar', theme: 'system' };
  },
}));

afterEach(() => {
  setLanguage('en');
  document.body.innerHTML = '';
});

const target = () => document.body.appendChild(document.createElement('div'));

it('sets the direction of the window from the interface language', () => {
  setLanguage('ar');
  expect(document.documentElement.dir).toBe('rtl');
  setLanguage('en');
  expect(document.documentElement.dir).toBe('ltr');
});

it('keeps an Arabic essay right-to-left in the editor of an English interface', () => {
  setLanguage('en');
  const essay = mount(Editor, {
    target: target(),
    props: {
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
      lang: 'ar',
      readOnly: false,
      oneditor: () => {},
      onupdate: () => {},
    },
  });
  flushSync();
  expect(document.querySelector('.ProseMirror')?.getAttribute('dir')).toBe('rtl');
  expect(document.documentElement.dir).toBe('ltr');
  unmount(essay);
});

it('changes the language from the settings, and does not touch an essay', async () => {
  const dialog = mount(Settings, { target: target(), props: { onclose: () => {} } });
  flushSync();
  await vi.waitFor(() => expect(document.body.textContent).toContain('/data/library.db'));

  const select = document.querySelector<HTMLSelectElement>('select[name="language"]')!;
  expect(document.activeElement).toBe(select);
  select.value = 'ar';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await vi.waitFor(() => expect(document.documentElement.dir).toBe('rtl'));
  flushSync();
  // Only the setting changes. No essay call occurs.
  expect(state.calls).toEqual([{ language: 'ar' }]);
  expect(document.querySelector('h2')?.textContent).toBe('الإعدادات');
  // The open dialog keeps the focus.
  expect(document.activeElement).toBe(select);
  unmount(dialog);
});

/** Gives the text that a component shows without a translation. */
function hardCoded(source: string): string[] {
  let markup = source.replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, '');
  // Removes {expressions}, from the inside to the outside.
  for (let last = ''; last !== markup;) {
    last = markup;
    markup = markup.replace(/\{[^{}]*\}/g, '');
  }
  const found: string[] = [];
  const tag = /<[^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*>/g;
  for (const [element] of markup.matchAll(tag)) {
    const attribute = /\s(aria-label|title|placeholder|alt)=("[^"]*"|'[^']*')/g;
    for (const [match, , value] of element.matchAll(attribute)) {
      if (/\p{L}/u.test(value)) found.push(match.trim());
    }
  }
  for (const text of markup.split(tag)) {
    if (/\p{L}/u.test(text)) found.push(text.trim());
  }
  return found;
}

describe('the text scanner', () => {
  it.each(['<p>Hello</p>', '<p>{a} مرحبا</p>', '<input placeholder="Name" />'])(
    'finds the text in %s',
    (source) => expect(hardCoded(source)).toHaveLength(1),
  );

  it('accepts translated text, code, and styles', () => {
    const source = `<script>const a = 'Text';</script>
      <button title={$t('x')} onclick={() => { a > 1; }}>{#if a}{$t('y', { n: 1 })}{/if} +</button>
      <style>p { color: red; }</style>`;
    expect(hardCoded(source)).toEqual([]);
  });
});

it('has no hard-coded interface text in a component (SC-008)', () => {
  // The gallery is not in a release build. Its texts are names of components and checks.
  const components = import.meta.glob<string>(['/src/**/*.svelte', '!/src/gallery/**'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  expect(Object.keys(components).length).toBeGreaterThan(5);
  const found = Object.entries(components).flatMap(([path, source]) =>
    hardCoded(source).map((text) => `${path}: ${text}`),
  );
  expect(found).toEqual([]);
});
