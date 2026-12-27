// The read-only copy of an essay from before a rebuild (006 FR-028).
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Rebuild } from '../../api';
import { items, para } from '../../method/test-helpers';
import EarlierDraftView from './EarlierDraftView.svelte';

let component: Record<string, unknown> | undefined;
const onclose = vi.fn();

function show(changes: Partial<Rebuild> = {}): void {
  const doc = {
    type: 'doc',
    attrs: { outline: items('a1 b2') },
    content: [para('a', undefined, 'Old words.')],
  };
  const draft: Rebuild = {
    id: 1,
    sheetId: 1,
    createdAt: Date.UTC(2026, 2, 5, 12),
    wordCount: 2,
    title: '',
    topic: 'Why?',
    lang: 'en',
    docJson: JSON.stringify(doc),
    ...changes,
  };
  component = mount(EarlierDraftView, { target: document.body, props: { draft, onclose } });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  onclose.mockClear();
  document.body.innerHTML = '';
});

const text = () => document.querySelector('.ProseMirror')!;

describe('earlier draft view', () => {
  it('shows the notice with the date, the topic, the outline, and the text', () => {
    show();
    expect(document.body.textContent).toContain('Earlier draft, Mar 5, 2026. Read-only.');
    expect(document.body.textContent).toContain('Why?');
    const rows = [...document.querySelectorAll('.copy-outline li')];
    expect(rows.map((row) => row.textContent!.trim())).toEqual(['Topic a.', 'Topic b.']);
    expect(text().textContent).toBe('Old words.');
  });

  it('is view-only', () => {
    show();
    expect(text().getAttribute('contenteditable')).toBe('false');
  });

  it('follows the direction of the essay language', () => {
    show({ lang: 'ar' });
    expect(document.querySelector('.draft-view .scroll')!.getAttribute('dir')).toBe('rtl');
  });

  it('closes with Close', () => {
    show();
    [...document.querySelectorAll('button')]
      .find((b) => b.textContent!.trim() === 'Close')!
      .click();
    expect(onclose).toHaveBeenCalledOnce();
  });
});
