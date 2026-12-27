// The first start of a new library opens the method pane on the outline (008 T047).
import { mountApp, settle } from './lib/tour/mountApp';
import { get } from 'svelte/store';
import { afterEach, expect, it } from 'vitest';
import { essay, library, reset } from './lib/tour/mockApp';
import { closeMethodPane, methodPane } from './lib/stores/ui';

let close: (() => Promise<void>) | undefined;

afterEach(async () => {
  await close?.();
  closeMethodPane();
});

async function open(newLibrary: boolean): Promise<void> {
  reset([essay(1)], { lastSheetId: 1, newLibrary, tourOffered: false });
  close = await mountApp();
  await settle();
}

it('opens the outline at the first start, with the tour offer', async () => {
  await open(true);
  expect(get(methodPane)).toEqual({ open: true, tab: 'outline' });
  expect(library.writes).toContainEqual(['settings.Update', { tourOffered: true }]);
});

it('keeps the method pane closed at a later start', async () => {
  await open(false);
  expect(get(methodPane).open).toBe(false);
});
