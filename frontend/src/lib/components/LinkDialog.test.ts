import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import LinkDialog from './LinkDialog.svelte';

const opened = vi.hoisted(() => [] as string[]);

vi.mock('../../../wailsjs/runtime/runtime', () => ({
  BrowserOpenURL: (url: string) => void opened.push(url),
}));

it('opens the current link from the keyboard path (FR-029)', () => {
  const target = document.body.appendChild(document.createElement('div'));
  const onclose = vi.fn();
  const app = mount(LinkDialog, {
    target,
    props: { href: 'https://example.com/a', onsave: () => true, onclose },
  });
  flushSync();
  target.querySelector<HTMLButtonElement>('.open')!.click();
  expect(opened).toEqual(['https://example.com/a']);
  expect(onclose).toHaveBeenCalled();
  unmount(app);
});

it('has no open button for a new link', () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(LinkDialog, {
    target,
    props: { href: '', onsave: () => true, onclose: () => {} },
  });
  flushSync();
  expect(target.querySelector('.open')).toBeNull();
  unmount(app);
});
