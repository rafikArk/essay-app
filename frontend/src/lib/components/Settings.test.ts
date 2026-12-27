import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import { openExternal } from '../api';
import { setLanguage } from '../i18n';
import Settings from './Settings.svelte';

vi.mock('../api', async (original) => ({
  ...(await original<typeof import('../api')>()),
  getAppInfo: vi.fn().mockResolvedValue({ version: '0.1.0', libraryPath: '/tmp/a.db' }),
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
