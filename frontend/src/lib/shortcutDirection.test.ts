// A shortcut that ends with a symbol must read "Ctrl+," in Arabic, not ",Ctrl+" (008 T046).
// The layout stays correct only while each shortcut is in its own LTR isolate.
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import Menu from './components/Menu.svelte';
import { fillTooltip } from './components/Tooltip';
import { setLanguage } from './i18n';
import ar from './i18n/ar.json';
import { keysOf } from './shortcuts';
import TourCard from './tour/TourCard.svelte';

const views: object[] = [];
const isolates = () =>
  [...document.querySelectorAll('bdi[dir="ltr"]')].map((node) => node.textContent!.trim());

describe.each([
  ['app.settings', 'Ctrl+,'],
  ['app.shortcutList', 'Ctrl+/'],
] as const)('the shortcut of %s in ar', (id, shown) => {
  beforeEach(() => setLanguage('ar'));
  afterEach(() => {
    for (const view of views.splice(0)) unmount(view);
    setLanguage('en');
    document.body.innerHTML = '';
  });

  it('is an LTR isolate in a tooltip', () => {
    const tip = document.body.appendChild(document.createElement('div'));
    fillTooltip(tip, { label: ar['settings.open'], keys: keysOf(id) });
    expect(isolates()).toContain(shown);
  });

  it('is an LTR isolate in a menu', () => {
    const items = [{ label: ar['settings.open'], keys: keysOf(id), onselect: () => {} }];
    views.push(mount(Menu, { target: document.body, props: { label: 'menu', items, open: true } }));
    flushSync();
    expect(isolates()).toContain(shown);
  });

  it('is an LTR isolate in a tour card', () => {
    const none = () => {};
    const props = {
      section: 'comfort' as const,
      number: 9,
      total: 22,
      title: ar['tour.step.comfort.settings.title'],
      body: `واختصارها {key:${id}}.`,
      titleId: 'tour-title',
      bodyId: 'tour-body',
      onnext: none,
      onback: none,
      onskip: none,
      onexit: none,
      onfinish: none,
      onlanguage: none,
    };
    views.push(mount(TourCard, { target: document.body, props }));
    flushSync();
    expect(isolates()).toContain(shown);
  });
});
