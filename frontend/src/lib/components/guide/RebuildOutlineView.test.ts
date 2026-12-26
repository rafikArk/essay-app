// The view of the new outline during a rebuild (006 FR-029).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StatePatch } from '../../api';
import { para, open, shape } from '../../method/test-helpers';
import RebuildOutlineView from './RebuildOutlineView.svelte';

const fake = vi.hoisted(() => ({ patches: [] as unknown[] }));
vi.mock('../../stores/guide', () => ({
  changeGuide: async (make: (state: unknown) => StatePatch) => void fake.patches.push(make({})),
}));

let component: Record<string, unknown> | undefined;
let editor: Editor;

function show(readOnly = false, outline = ''): void {
  editor = open([para('a', undefined, 'Essay words.')], outline, readOnly);
  component = mount(RebuildOutlineView, {
    target: document.body,
    props: { editor, topic: 'Why?', lang: 'en', readOnly },
  });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  editor.destroy();
  fake.patches.length = 0;
  document.body.innerHTML = '';
});

const button = (name: string, within: ParentNode = document) =>
  [...within.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
const dialog = () => document.querySelector('dialog');
const press = async (name: string, within?: ParentNode) => {
  button(name, within).click();
  for (let i = 0; i < 3; i++) await tick();
  flushSync();
};

describe('rebuild outline view', () => {
  it('shows the topic and the outline rows, with no essay text', async () => {
    show();
    expect(document.querySelector('.topic')!.textContent).toBe('Why?');
    expect(document.body.textContent).not.toContain('Essay words.');
    await press('Add first item');
    expect(document.querySelectorAll('.outline-row textarea')).toHaveLength(1);
    expect(shape(editor)).not.toBe('');
  });

  it('ends the outline phase with Outline done', async () => {
    show();
    await press('Outline done');
    expect(fake.patches).toEqual([{ rebuildPhase: 'place' }]);
  });

  it('shows the essay only after a confirmation', async () => {
    show();
    await press('Show essay');
    expect(dialog()!.textContent).toContain('the old material');
    expect(document.activeElement).toBe(button('Cancel', dialog()!));
    await press('Cancel', dialog()!);
    expect(dialog()).toBeNull();
    expect(fake.patches).toEqual([]);

    await press('Show essay');
    await press('Show essay', dialog()!);
    expect(fake.patches).toEqual([{ rebuildPhase: 'place' }]);
  });

  it('changes nothing for a guide that is read-only', async () => {
    show(true);
    await press('Outline done');
    await press('Show essay');
    expect(dialog()).toBeNull();
    expect(fake.patches).toEqual([]);
  });
});
