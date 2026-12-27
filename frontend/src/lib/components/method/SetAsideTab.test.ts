// The Set aside tab (specs/002-method-tools/contracts/screens.md "Set aside tab", FR-036, FR-037).
import type { Editor } from '@tiptap/core';
import { undo } from '@tiptap/pm/history';
import { flushSync, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setEditable } from '../../editor/createEditor';
import { saveForLater } from '../../method/commands';
import { setAsideEntries } from '../../method/query';
import { id as itemId, open, para, run } from '../../method/test-helpers';
import { openSetAside } from '../../stores/ui';
import SetAsideTab from './SetAsideTab.svelte';

vi.mock('../../api', () => ({
  setWindowTitle: async () => {},
  setSpellLanguage: async () => ({ available: true }),
  saveSettings: async () => ({}),
}));

let editor: Editor;
let component: object;

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await tick();
  await new Promise((resolve) => setTimeout(resolve));
  flushSync();
}

/** Saves the named blocks one at a time, then shows the tab. */
async function show(saved: string[] = ['p', 'q']): Promise<void> {
  editor = open([para('p', 'a'), para('q'), para('r')], 'a1');
  for (const name of saved) {
    let from = 0;
    editor.state.doc.forEach((node, pos) => {
      if (node.textContent === `Text ${name}.`) from = pos + 1;
    });
    editor.commands.setTextSelection({ from, to: from + `Text ${name}.`.length });
    run(editor, saveForLater(editor.state));
  }
  component = mount(SetAsideTab, { target: document.body, props: { editor, lang: 'en' } });
  await settle();
}

const rows = () => [...document.querySelectorAll<HTMLButtonElement>('.set-aside-row .row-main')];
const excerpts = () => rows().map((row) => row.querySelector('.excerpt')!.textContent!.trim());
const text = () => editor.state.doc.textContent;
const dialog = () => document.querySelector('dialog');
const named = (name: string, within: ParentNode = document) =>
  [...within.querySelectorAll<HTMLElement>('button, [role="menuitem"]')].find(
    (found) =>
      (found.getAttribute('aria-label') ?? found.textContent!.trim()) === name ||
      (found.role === 'menuitem' && found.textContent!.includes(name)),
  )!;

async function press(target: Element, key: string, init: KeyboardEventInit = {}): Promise<void> {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  );
  await settle();
}

async function choose(item: string): Promise<void> {
  named('Actions for set-aside text').click();
  await settle();
  named(item).click();
  await settle();
}

afterEach(() => {
  void unmount(component);
  editor.destroy();
  document.body.innerHTML = '';
});

// jsdom has no layout.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects ??= noRects;
(Text.prototype as unknown as Range).getClientRects = noRects;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();
Element.prototype.scrollIntoView ??= () => {};

describe('SetAsideTab', () => {
  it('shows the empty state', async () => {
    await show([]);
    expect(document.body.textContent).toContain('Nothing set aside');
  });

  it('shows the newest material first, with its date and its origin item', async () => {
    await show();
    expect(excerpts()).toEqual(['Text q.', 'Text p.']);
    expect(rows()[0].querySelector('.date')!.textContent).toMatch(/\d\d:\d\d/);
    expect(rows()[0].querySelector('.origin')).toBeNull();
    expect(rows()[1].querySelector('.origin')!.textContent!.trim()).toBe('Topic a.');
  });

  it('puts material back to its origin with Enter', async () => {
    await show();
    await press(rows()[1], 'Enter');
    expect(text()).toBe('Text p.Text r.');
    expect(excerpts()).toEqual(['Text q.']);
    expect(document.activeElement).toBe(rows()[0]);
  });

  it('puts material back at the cursor with Shift+Enter', async () => {
    await show(['p']);
    editor.commands.setTextSelection(editor.state.doc.content.size - 1);
    await press(rows()[0], 'Enter', { shiftKey: true });
    expect(text()).toBe('Text q.Text r.Text p.');
    expect(rows()).toHaveLength(0);
  });

  it('has the row actions in a menu', async () => {
    await show(['p']);
    await choose('Put back');
    expect(text()).toBe('Text p.Text q.Text r.');
  });

  it('asks before it deletes, and undoes the delete with Mod-Z', async () => {
    await show();
    await press(rows()[0], 'Delete');
    // The material keeps its own direction in the message.
    expect(dialog()!.textContent).toContain('“\u2068Text q.\u2069”');
    named('Cancel', dialog()!).click();
    await settle();
    expect(excerpts()).toEqual(['Text q.', 'Text p.']);

    await press(rows()[0], 'Delete');
    named('Delete', dialog()!).click();
    await settle();
    expect(excerpts()).toEqual(['Text p.']);
    expect(text()).toBe('Text r.');

    await press(rows()[0], 'z', { ctrlKey: true });
    expect(excerpts()).toEqual(['Text q.', 'Text p.']);
  });

  it('shows a change that comes from the essay', async () => {
    await show(['p']);
    undo(editor.state, editor.view.dispatch);
    await settle();
    expect(rows()).toHaveLength(0);
  });

  it('has no actions in view-only mode', async () => {
    await show(['p']);
    setEditable(editor, false);
    await settle();
    expect(document.querySelector('.set-aside-row .row-action')).toBeNull();
    await press(rows()[0], 'Enter');
    await press(rows()[0], 'Delete');
    expect(dialog()).toBeNull();
    expect(excerpts()).toEqual(['Text p.']);
  });
});

describe('a set-aside search result', () => {
  it('selects the entry and gives it the focus', async () => {
    await show();
    const entry = setAsideEntries(editor.state.doc)[1];
    openSetAside(entry.id);
    await settle();
    expect(document.activeElement).toBe(rows()[1]);
    expect(rows()[1].getAttribute('aria-current')).toBe('true');
  });
});
