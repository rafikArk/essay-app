import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import { openExternal } from '../api';
import { setLanguage } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import Settings from './Settings.svelte';

vi.mock('../api', async (original) => ({
  ...(await original<typeof import('../api')>()),
  getAppInfo: vi.fn().mockResolvedValue({
    version: '0.1.0',
    libraryPath: '/tmp/a.db',
    libraryName: 'Poems',
    libraryFolder: '/tmp/Poems',
  }),
  openExternal: vi.fn(),
}));

it('has an About section with the license, the credits, and the repository link', () => {
  setLanguage('en');
  const target = document.body.appendChild(document.createElement('div'));
  const dialog = mount(Settings, { target, props: { onclose: () => {} } });
  flushSync();
  const about = target.querySelector('section')!;
  expect(about.textContent).toContain('License: MIT');
  expect(about.textContent).toContain('Wails (MIT license)');
  expect(about.textContent).toContain('OFL-1.1');
  expect(about.textContent).toContain('GPOS');
  about.querySelector('button')!.click();
  expect(openExternal).toHaveBeenCalledExactlyOnceWith('https://github.com/rafikArk/essay-app');
  unmount(dialog);
  target.remove();
});

it.each([
  ['en', en],
  ['ar', ar],
] as const)('shows the open library and its folder in %s (009 FR-021)', async (lang, text) => {
  setLanguage(lang);
  const target = document.body.appendChild(document.createElement('div'));
  const dialog = mount(Settings, { target, props: { onclose: () => {} } });
  await vi.waitFor(() => expect(target.querySelector('dl')).not.toBeNull());
  const rows = [...target.querySelectorAll('dt')].map((term) => [
    term.textContent,
    term.nextElementSibling!.textContent,
  ]);
  expect(rows).toEqual([
    [text['settings.version'], '0.1.0'],
    [text['settings.libraryName'], 'Poems'],
    [text['settings.libraryFolder'], '/tmp/Poems'],
    [text['settings.libraryPath'], '/tmp/a.db'],
  ]);
  expect(target.querySelectorAll('dd bdi[dir="ltr"]')).toHaveLength(3);
  await unmount(dialog);
  target.remove();
  setLanguage('en');
});
