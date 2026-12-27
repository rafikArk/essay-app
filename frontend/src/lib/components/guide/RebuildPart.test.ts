// The rebuild part of step 8: the wait since step 7 and the earlier drafts (006 FR-028, FR-030).
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RebuildSummary } from '../../api';
import RebuildPart from './RebuildPart.svelte';

let component: Record<string, unknown> | undefined;
const onopen = vi.fn();

function show(rebuilds: RebuildSummary[] | null, step7DoneAt: number | null = null): void {
  component = mount(RebuildPart, {
    target: document.body,
    props: { rebuilds, step7DoneAt, onopen },
  });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  onopen.mockClear();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

const copy = (id: number, day: number): RebuildSummary => ({
  id,
  sheetId: 1,
  createdAt: Date.UTC(2026, 2, day, 12),
  wordCount: 100 * id,
});

describe('rebuild part of step 8', () => {
  it('lists each earlier draft with its date and words, and opens it', () => {
    show([copy(2, 5), copy(1, 3)]);
    const rows = [...document.querySelectorAll<HTMLButtonElement>('li button')];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Mar 5, 2026');
    expect(rows[0].textContent).toContain('Words: 200');
    rows[1].click();
    expect(onopen).toHaveBeenCalledWith(1);
  });

  it('says that a rebuild keeps a copy, with no earlier draft', () => {
    show([]);
    expect(document.body.textContent).toContain('No earlier drafts');
    expect(document.body.textContent).toContain('A rebuild keeps a copy of the essay here.');
  });

  it('shows nothing before the list loads', () => {
    show(null);
    expect(document.body.textContent!.trim()).toBe('');
  });

  it('shows the days since step 7', () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 2, 5, 12) });
    show([], Date.UTC(2026, 2, 4, 12));
    expect(document.body.textContent).toContain('Days since step 7: 1. A wait of 2 days helps.');
  });

  it('shows no days when step 7 is not done', () => {
    show([]);
    expect(document.body.textContent).not.toContain('since step 7');
  });
});
