// The whole app on the fake library, for the tour tests.
import './mockBindings';
import { flushSync, mount, unmount } from 'svelte';
import { vi } from 'vitest';
import App from '../../App.svelte';
import { fakeLayout } from './mockApp';

export const settle = async (): Promise<void> => {
  await vi.waitFor(() => new Promise((resolve) => setTimeout(resolve)));
  flushSync();
};

/** Mounts the app. The result removes it. */
export async function mountApp(): Promise<() => Promise<void>> {
  fakeLayout();
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  flushSync();
  await settle();
  return async () => {
    await unmount(app);
    target.remove();
  };
}

/** The elements of a `data-tour` id that are not in a hidden part. */
export const shown = (id: string): Element[] =>
  [...document.querySelectorAll(`[data-tour="${id}"]`)].filter((node) => !node.closest('[hidden]'));
