// The short line of the guide on the other tabs of the method pane (006 US2).
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../../i18n';
import { guide } from '../../stores/guide';
import { guideProgress } from '../../stores/guideProgress';
import GuideStrip from './GuideStrip.svelte';

vi.mock('../../stores/guide', async () => {
  const { writable } = await import('svelte/store');
  return { guide: writable(null) };
});
vi.mock('../../stores/guideProgress', async () => {
  const { writable } = await import('svelte/store');
  return { guideProgress: writable(null) };
});

let component: Record<string, unknown> | undefined;
const onopen = vi.fn();

function show(currentStep: number, step?: object, id = 'outline'): void {
  (guide as never as { set(v: unknown): void }).set({ enabled: true, currentStep });
  (guideProgress as never as { set(v: unknown): void }).set(step ? { [id]: step } : null);
  component = mount(GuideStrip, { target: document.body, props: { onopen } });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = '';
  setLanguage('en');
  vi.clearAllMocks();
});

const text = () => document.querySelector('.guide-strip .text')!.textContent!.replace(/\s+/g, ' ');
const line = { key: 'guide.progress.items', values: { count: 9, min: 10, max: 15 } };

describe('guide strip', () => {
  it('shows the step name and the main count', () => {
    show(4, { met: false, lines: [line] });
    expect(text()).toContain('Step 4: Outline');
    expect(text()).toContain('Main items: 9. Range: 10 to 15.');
  });

  it('shows Met for a step with no count', () => {
    show(1, { met: true, lines: [] }, 'topic');
    expect(text()).toContain('Met');
  });

  it('shows the step name before the counts are ready', () => {
    show(4);
    expect(text().trim()).toBe('Step 4: Outline');
  });

  it('opens the guide with its link button', () => {
    show(4);
    const button = document.querySelector('button')!;
    expect(button.textContent!.trim()).toBe('Guide');
    button.click();
    expect(onopen).toHaveBeenCalledOnce();
  });
});
