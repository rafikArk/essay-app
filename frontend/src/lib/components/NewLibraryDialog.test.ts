import { flushSync, mount, unmount } from 'svelte';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { openingNotice } from '../stores/ui';
import NewLibraryDialog from './NewLibraryDialog.svelte';

const calls = vi.hoisted(() => [] as unknown[][]);
const state = vi.hoisted(() => ({ error: '', picked: '' }));

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/libraries/Service', () => ({
  Create: async (parent: string, name: string) => {
    if (state.error) throw state.error;
    calls.push(['Create', parent, name]);
    return { folder: `${parent}/${name}`, name, isDefault: false };
  },
  ChooseFolder: async (start: string, title: string) => {
    calls.push(['Choose', start, title]);
    return state.picked;
  },
}));

let target: HTMLElement;
let view: object;
const closed = vi.fn();

const settle = async () => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
  flushSync();
};
const input = () => target.querySelector('input')!;
const full = () => target.querySelector('.target bdi')!.textContent;
const press = async (label: string) => {
  [...target.querySelectorAll('button')]
    .find((button) => button.textContent!.trim() === label)!
    .click();
  await settle();
};
async function type(name: string): Promise<void> {
  input().value = name;
  input().dispatchEvent(new Event('input', { bubbles: true }));
  await settle();
}

async function start(parent = '/home/writer'): Promise<void> {
  target = document.body.appendChild(document.createElement('div'));
  view = mount(NewLibraryDialog, { target, props: { parent, onclose: closed } });
  flushSync();
  await settle();
}

beforeEach(() => {
  calls.length = 0;
  state.error = '';
  state.picked = '';
  closed.mockReset();
  openingNotice.set(null);
});

afterEach(async () => {
  await unmount(view);
  target.remove();
  setLanguage('en');
});

describe.each([
  ['en', en],
  ['ar', ar],
] as const)('the New library dialog in %s', (lang, text) => {
  it('shows the fields, the target path, and the warning', async () => {
    setLanguage(lang);
    await start();
    expect(target.querySelector('h2')!.textContent).toBe(text['libraries.newTitle']);
    expect(input().getAttribute('dir')).toBe('auto');
    expect(document.activeElement).toBe(input());
    expect(target.textContent).toContain(text['libraries.name']);
    expect(target.textContent).toContain(text['libraries.location']);
    expect(target.textContent).toContain(text['libraries.syncWarning']);
    await type('Poems');
    expect(full()).toBe('/home/writer/Poems');
    expect(target.querySelector('.target bdi')!.getAttribute('dir')).toBe('ltr');
  });

  it('takes another location', async () => {
    setLanguage(lang);
    await start();
    await press(text['libraries.choose']);
    // A cancel keeps the location.
    await type('Poems');
    expect(full()).toBe('/home/writer/Poems');
    state.picked = '/media/usb';
    await press(text['libraries.choose']);
    expect(calls.at(-1)).toEqual(['Choose', '/home/writer', text['libraries.chooseFolder']]);
    expect(full()).toBe('/media/usb/Poems');
  });

  it('creates the library, tells the writer, and closes', async () => {
    setLanguage(lang);
    await start();
    await type('Poems');
    await press(text['libraries.create']);
    expect(calls).toEqual([['Create', '/home/writer', 'Poems']]);
    expect(get(openingNotice)).toMatchObject({ title: 'Poems' });
    expect(closed).toHaveBeenCalledOnce();
  });

  it.each([
    ['ESSAY:invalid_input:name', 'name', 'libraries.nameError'],
    ['ESSAY:conflict:name', 'location', 'libraries.nameTaken'],
    ['ESSAY:not_found:parent', 'location', 'libraries.folderMissing'],
  ] as const)('shows %s under its field, and stays', async (error, field, key) => {
    setLanguage(lang);
    await start();
    state.error = error;
    await type('Poems');
    await press(text['libraries.create']);
    const shown = target.querySelector(`[data-field="${field}"] [role="alert"]`)!;
    expect(shown.textContent!.trim()).toBe(text[key]);
    expect(target.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(closed).not.toHaveBeenCalled();
    await type('Other');
    expect(target.querySelector('[role="alert"]')).toBeNull();
  });
});

it('keeps the separator of a Windows path, and closes with Cancel', async () => {
  await start('C:\\');
  await type('Poems');
  expect(full()).toBe('C:\\Poems');
  await press(en['dialog.cancel']);
  expect(closed).toHaveBeenCalledOnce();
});
