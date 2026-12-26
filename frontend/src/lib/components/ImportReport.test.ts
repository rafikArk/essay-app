import { flushSync, mount, unmount } from 'svelte';
import { afterEach, expect, it, vi } from 'vitest';
import type { ImportFile } from '../api/import';
import { setLanguage } from '../i18n';
import ImportReport from './ImportReport.svelte';

const file = (over: Partial<ImportFile>): ImportFile => ({
  path: '/tmp/a.md',
  name: 'a.md',
  ok: true,
  sheetId: 1,
  title: 'A title',
  lang: 'en',
  dropped: [],
  error: '',
  ...over,
});

const report = {
  files: [
    file({}),
    file({ name: 'b.docx', title: 'مقال', lang: 'ar', dropped: ['images', 'tables'] }),
    file({ name: 'c.doc', ok: false, title: '', error: 'protected_or_old' }),
    file({ name: 'd.txt', ok: false, title: '', error: 'a_new_code' }),
    file({ name: 'e.md', title: '' }),
  ],
  createdIds: [1, 2, 3],
};

let app: ReturnType<typeof mount> | undefined;
let target: HTMLElement;
const onclose = vi.fn();

function open(): void {
  target = document.body.appendChild(document.createElement('div'));
  app = mount(ImportReport, { target, props: { report, onclose } });
  flushSync();
}

afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  target.remove();
  setLanguage('en');
  vi.clearAllMocks();
});

const rows = () => [...target.querySelectorAll('li')];
const texts = (row: Element) => [...row.children].map((part) => part.textContent!.trim());

it('has one row for each file, in the order of the report', () => {
  open();
  expect(target.querySelector('h2')!.textContent).toBe('Import results');
  expect(rows().map(texts)).toEqual([
    ['a.md', 'A title', 'English'],
    ['b.docx', 'مقال', 'العربية', 'Left out: images, tables'],
    [
      'c.doc',
      'The file has a password, or it is an old .doc file. Save it as .docx with no password.',
    ],
    ['d.txt', 'An error occurred: a_new_code'],
    ['e.md', 'Untitled', 'English'],
  ]);
  expect(rows()[2].querySelector('.failed')).not.toBeNull();
  expect(rows()[0].querySelector('.failed')).toBeNull();
});

it('gives each name and title its own direction', () => {
  open();
  expect(rows()[1].querySelectorAll('[dir="auto"]')).toHaveLength(2);
});

it('uses the interface language for the messages', () => {
  setLanguage('ar');
  open();
  expect(texts(rows()[1])[3]).toBe('لم يُستورد: الصور، الجداول');
});

it('closes with the Close button and with Escape', () => {
  open();
  const button = target.querySelector('button')!;
  expect(button.textContent!.trim()).toBe('Close');
  expect(document.activeElement).toBe(button);
  button.click();
  target.querySelector('dialog')!.dispatchEvent(new Event('cancel'));
  expect(onclose).toHaveBeenCalledTimes(2);
});
