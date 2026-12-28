import { flushSync, mount, unmount } from 'svelte';
import { expect, it, vi } from 'vitest';
import App from '../../App.svelte';

const state = vi.hoisted(() => ({ calls: [] as string[], trashed: false }));
const row = vi.hoisted(() => () => ({
  id: 1,
  groupId: null,
  lang: 'en',
  title: 'First',
  topic: '',
  excerpt: '',
  starred: false,
  trashed: state.trashed,
  revision: 0,
  updatedAt: 1,
  docJson: '{"type":"doc","content":[{"type":"paragraph"}]}',
}));

vi.mock('../../../wailsjs/runtime/runtime', () => ({ EventsOn: () => {} }));
vi.mock('../../../wailsjs/go/settings/Service', () => ({
  Get: async () => ({
    resolvedLanguage: 'en',
    lastSheetId: 1,
    scope: { kind: 'all' },
    sort: { field: 'updated', order: 'desc' },
    find: { matchCase: false, ignoreDiacritics: true },
  }),
  Update: async () => ({ resolvedLanguage: 'en' }),
}));
vi.mock('../../../wailsjs/go/app/App', () => ({ SetWindowTitle: async () => {} }));
vi.mock('../../../wailsjs/go/libraries/Service', () => {
  const current = { folder: '/data/essayapp', name: 'essayapp', isDefault: true };
  return {
    List: async () => ({ current, default: { ...current, state: 'open' }, recent: [] }),
  };
});
vi.mock('../../../wailsjs/go/library/Groups', () => ({
  List: async () => [
    { id: 4, parentId: null, name: 'Outer', color: 'red', icon: 'book', position: 0 },
    { id: 5, parentId: 4, name: 'Inner', color: 'none', icon: 'folder', position: 0 },
  ],
  DeletePreview: async () => ({ subgroups: 1, sheets: 2 }),
}));
vi.mock('../../../wailsjs/go/library/Sheets', () => ({
  List: async (query: { scope: string }) => {
    state.calls.push(`List ${query.scope}`);
    return state.trashed === (query.scope === 'trash') ? [row()] : [];
  },
  Get: async () => row(),
  Trash: async () => {
    state.calls.push('Trash');
    state.trashed = true;
  },
  DeleteForever: async (ids: number[]) => void state.calls.push(`DeleteForever ${ids}`),
}));

const settle = async () => {
  await vi.waitFor(() => new Promise((resolve) => setTimeout(resolve)));
  flushSync();
};

it('shows groups, trashes with Delete, and keeps a trashed essay view-only', async () => {
  const target = document.body.appendChild(document.createElement('div'));
  const app = mount(App, { target });
  const find = <T extends HTMLElement = HTMLButtonElement>(selector: string) =>
    target.querySelector<T>(selector)!;
  const click = async (selector: string) => {
    find(selector).click();
    await settle();
  };
  flushSync();
  await settle();

  const inner = find('.group[data-icon="folder"]');
  expect(inner.textContent).toContain('Inner');
  expect(inner.closest('li')!.getAttribute('style')).toContain('1 * var(--space-4)');

  // The chevron closes and opens a group with subgroups.
  await click('[aria-label="Subgroups: Outer"]');
  expect(target.querySelector('.group[data-icon="folder"]')).toBeNull();
  expect(find('[aria-label="Subgroups: Outer"]').getAttribute('aria-expanded')).toBe('false');
  await click('[aria-label="Subgroups: Outer"]');
  expect(target.querySelector('.group[data-icon="folder"]')).not.toBeNull();

  find('[aria-label="Group actions: Outer"]').click();
  flushSync();
  // The panel is not inside the list, so the list does not move (P23).
  const panel = find('.sidebar [role="dialog"]');
  expect(panel.closest('ul')).toBeNull();
  expect(document.activeElement).toBe(panel.querySelector('input.rename'));
  find('input.rename').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );
  flushSync();
  expect(target.querySelector('.sidebar [role="dialog"]')).toBeNull();
  expect(document.activeElement).toBe(find('[aria-label="Group actions: Outer"]'));
  find('[aria-label="Group actions: Outer"]').click();
  flushSync();
  await click('.sidebar .delete-group');
  expect(find('dialog').textContent).toContain('Subgroups to delete: 1.');
  expect(find('dialog').textContent).toContain('trash: 2.');
  await click('dialog button');
  expect(document.activeElement).toBe(find('[aria-label="Group actions: Outer"]'));

  // Mod-F in the sheet list moves to the filter.
  find('.row').dispatchEvent(
    new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true }),
  );
  expect(document.activeElement).toBe(find('.filter'));

  find('.row').dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
  await settle();
  expect(state.calls).toContain('Trash');
  expect(target.querySelector('.ProseMirror')).toBeNull();
  // The toast shows after each move to the trash.
  expect(find('[data-pane="toast"]').textContent).toContain('to the trash');

  await click('[data-view="trash"]');
  await click('.row');
  expect(find('.ProseMirror').getAttribute('contenteditable')).toBe('false');
  expect(find<HTMLTextAreaElement>('textarea.title').readOnly).toBe(true);
  expect(target.querySelector('[role="toolbar"]')).toBeNull();

  await click('.essay .banner .danger-quiet');
  expect(state.calls).not.toContain('DeleteForever 1');
  await click('dialog .danger');
  expect(state.calls).toContain('DeleteForever 1');
  unmount(app);
});
