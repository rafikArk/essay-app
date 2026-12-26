import { flushSync, mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import BidiText from './BidiText.svelte';

it('isolates a quote and a foreign run, and adds no characters', () => {
  const target = document.createElement('div');
  const text = 'قال «Hello world» ثم C سكت.';
  const view = mount(BidiText, { target, props: { text, lang: 'ar' } });
  flushSync();
  expect(target.textContent).toBe(text);
  const isolated = [...target.querySelectorAll('bdi')].map((e) => [e.dir, e.textContent]);
  expect(isolated).toContainEqual(['ltr', 'Hello world']);
  expect(isolated).toContainEqual(['ltr', 'C']);
  unmount(view);
});
