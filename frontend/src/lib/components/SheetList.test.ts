import { flushSync, mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import type { SheetSummary } from '../api';
import SheetList from './SheetList.svelte';

it('draws one page of rows, and more on scroll', () => {
  const sheets = Array.from({ length: 250 }, (_, i) => ({
    id: i + 1,
    title: `Essay ${i}`,
    topic: '',
    excerpt: '',
    lang: 'en',
  })) as SheetSummary[];
  const target = document.createElement('div');
  const none = () => {};
  const view = mount(SheetList, {
    target,
    props: { sheets, onopen: none, onnew: none, ondeleteforever: none },
  });
  flushSync();
  const rows = () => target.querySelectorAll('li').length;
  expect(rows()).toBe(100);
  // jsdom has no layout, so each scroll is at the end of the list.
  for (const want of [200, 250]) {
    target.querySelector('ul')!.dispatchEvent(new Event('scroll'));
    flushSync();
    expect(rows()).toBe(want);
  }
  unmount(view);
});
