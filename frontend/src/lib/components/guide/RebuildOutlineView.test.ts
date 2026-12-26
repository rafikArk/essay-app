// The view of the new outline during a rebuild (006 FR-029).
import type { Editor } from '@tiptap/core';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StatePatch } from '../../api';
import { items, para, open, shape } from '../../method/test-helpers';
import RebuildOutlineView from './RebuildOutlineView.svelte';

const fake = vi.hoisted(() => ({
  patches: [] as unknown[],
  /** The outline of the newest copy. */
  kept: [] as unknown[],
  cleared: 0,
}));
vi.mock('../../stores/guide', () => ({
  changeGuide: async (make: (state: unknown) => StatePatch) => void fake.patches.push(make({})),
  newestCopyOutline: async () => fake.kept,
  clearOutline: (editor: Editor) => {
    fake.cleared++;
    editor.commands.command(({ tr }) => !!tr.setDocAttribute('outline', null));
  },
}));

let component: Record<string, unknown> | undefined;
let editor: Editor;

async function show(readOnly = false, outline = ''): Promise<void> {
  editor = open([para('a', undefined, 'Essay words.')], outline, readOnly);
  component = mount(RebuildOutlineView, {
    target: document.body,
    props: { editor, topic: 'Why?', lang: 'en', readOnly },
  });
  await settle();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  editor.destroy();
  fake.patches.length = 0;
  fake.kept = [];
  fake.cleared = 0;
  document.body.innerHTML = '';
});

const button = (name: string, within: ParentNode = document) =>
  [...within.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;
const dialog = () => document.querySelector('dialog');
const settle = async () => {
  await new Promise((done) => setTimeout(done));
  await tick();
  flushSync();
};
const press = async (name: string, within?: ParentNode) => {
  button(name, within).click();
  await settle();
};
const rows = () => document.querySelectorAll('.outline-row textarea');

describe('rebuild outline view', () => {
  it('shows the topic and the outline rows, with no essay text', async () => {
    await show();
    expect(document.querySelector('.topic')!.textContent).toBe('Why?');
    expect(document.body.textContent).not.toContain('Essay words.');
    await press('Add first item');
    expect(document.querySelectorAll('.outline-row textarea')).toHaveLength(1);
    expect(shape(editor)).not.toBe('');
  });

  it('ends the outline phase with Outline done', async () => {
    await show();
    await press('Outline done');
    expect(fake.patches).toEqual([{ rebuildPhase: 'place' }]);
  });

  it('shows the essay only after a confirmation', async () => {
    await show();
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
    await show(true);
    await press('Outline done');
    await press('Show essay');
    expect(dialog()).toBeNull();
    expect(fake.patches).toEqual([]);
  });

  // A crash between the copy and the clear leaves the old outline in the essay.
  it('asks to clear an outline that equals the outline of the newest copy', async () => {
    fake.kept = items('a1 b2');
    await show(false, 'a1 b2');
    expect(document.body.textContent).toContain('Clear the old outline?');
    expect(document.body.textContent).not.toContain('Topic a.');
    expect(rows()).toHaveLength(0);
    expect(button('Outline done')).toBeUndefined();

    await press('Clear outline');
    expect(fake.cleared).toBe(1);
    expect(document.body.textContent).not.toContain('Clear the old outline?');
    expect(button('Outline done')).toBeTruthy();
  });

  it('keeps an outline that differs from the copy', async () => {
    fake.kept = items('a1 b2');
    await show(false, 'a1 c2');
    expect(document.body.textContent).not.toContain('Clear the old outline?');
    expect(rows()).toHaveLength(2);
  });

  it('does not ask with an empty outline', async () => {
    await show();
    expect(document.body.textContent).not.toContain('Clear the old outline?');
  });

  it('cannot clear for a guide that is read-only', async () => {
    fake.kept = items('a1');
    await show(true, 'a1');
    await press('Clear outline');
    expect(fake.cleared).toBe(0);
  });
});
