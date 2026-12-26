// The two paragraphs of a trial, side by side (006 contracts/screens.md "Trial compare view").
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, expect, it, vi } from 'vitest';
import TrialCompare from './TrialCompare.svelte';
import source from './TrialCompare.svelte?raw';
import { cssOf } from '../../styles/cssOf';

let component: Record<string, unknown> | undefined;
const onkeep = vi.fn();

function show(props: Partial<{ lang: 'en' | 'ar'; readOnly: boolean }> = {}): void {
  component = mount(TrialCompare, {
    target: document.body,
    props: { original: 'The old text.', trial: 'The new text.', lang: 'en', onkeep, ...props },
  });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = '';
  vi.clearAllMocks();
});

const figures = () =>
  [...document.querySelectorAll('figure')].map((figure) => [
    figure.querySelector('figcaption')!.textContent!.trim(),
    figure.querySelector('blockquote')!.textContent!.trim(),
  ]);
const buttons = () => [...document.querySelectorAll('button')];

it('shows the original and the trial, and keeps the one that the writer picks', () => {
  show();
  expect(figures()).toEqual([
    ['Original', 'The old text.'],
    ['Trial', 'The new text.'],
  ]);
  expect(buttons().map((b) => b.textContent!.trim())).toEqual(['Keep original', 'Keep trial']);
  expect(document.querySelector('textarea, [contenteditable="true"]')).toBeNull();
  buttons()[0].click();
  buttons()[1].click();
  expect(onkeep.mock.calls).toEqual([['original'], ['trial']]);
});

it.each(['en', 'ar'] as const)('shows the %s text in the essay direction', (lang) => {
  show({ lang });
  for (const quote of document.querySelectorAll('blockquote')) {
    expect(quote.getAttribute('dir')).toBe(lang === 'ar' ? 'rtl' : 'ltr');
    expect(quote.getAttribute('lang')).toBe(lang);
  }
});

it('keeps nothing on a view-only essay', () => {
  show({ readOnly: true });
  for (const button of buttons()) button.click();
  expect(buttons().map((b) => b.getAttribute('aria-disabled'))).toEqual(['true', 'true']);
  expect(onkeep).not.toHaveBeenCalled();
});

// The pane is narrow at 800x600: the Arabic "Keep trial" label was wider than the pane.
it('wraps a long button label inside the pane', () => {
  const [css] = cssOf('TrialCompare.svelte', source);
  const rule = css.match(/\.actions :global\(button\) \{([^}]*)\}/)?.[1];
  expect(rule).toContain('white-space: normal');
  expect(rule).toContain('max-inline-size: 100%');
  expect(rule).toContain('block-size: auto');
});
