import { describe, expect, it } from 'vitest';
import ar from './i18n/ar.json';
import en from './i18n/en.json';
import { areas, displayKeys, isModAltKey, keysOf, shortcuts, stopsSelectAll } from './shortcuts';

const sources = import.meta.glob<string>('/src/**/*.svelte', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const listed: string[] = shortcuts.flatMap((entry) => entry.keys.split(' '));

/** Two controls of one area that never have the focus together. */
const apart = ['find.next find.replaceOne', 'history.confirmSave history.preview'];

/** The pairs of commands that claim one key in one place of the focus. */
function clashes(entries: readonly { id: string; keys: string; area: string }[]): string[] {
  const found: string[] = [];
  entries.forEach((one, at) => {
    for (const other of entries.slice(at + 1)) {
      // An app key works in all places, so no other command has it.
      if (one.area !== other.area && one.area !== 'app' && other.area !== 'app') continue;
      const shared = one.keys
        .split(' ')
        .filter((keys) => other.keys.split(' ').includes(keys))
        // In the library and in the text, one area has one command for each of these.
        .filter((keys) => keys !== 'Escape' && keys !== 'Control+Z');
      if (shared.length > 0 && !apart.includes(`${one.id} ${other.id}`))
        found.push(`${one.id} ${other.id}`);
    }
  });
  return found;
}

describe('the shortcut registry', () => {
  it('holds each literal aria-keyshortcuts value of the components', () => {
    const used = Object.values(sources).flatMap((source) =>
      [...source.matchAll(/aria-keyshortcuts="([^"{]*)"/g)].map((match) => match[1]),
    );
    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((keys) => !listed.includes(keys))).toEqual([]);
  });

  it('has a text in each language for each label', () => {
    for (const { label } of shortcuts) {
      expect(en[label], label).toBeTruthy();
      expect(ar[label], label).toBeTruthy();
    }
  });

  it('has the areas of the method tools after the editor blocks', () => {
    expect(areas.slice(areas.indexOf('editor-blocks') + 1)).toEqual([
      'method-pane',
      'set-aside',
      'rewrite',
      'reorder',
      'find',
      'history',
      'guide',
      'tour',
    ]);
    for (const area of areas) {
      expect(en[`shortcuts.area.${area}`], area).toBeTruthy();
      expect(ar[`shortcuts.area.${area}`], area).toBeTruthy();
    }
  });

  it('gives each id and each key to one command', () => {
    const ids = shortcuts.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(clashes(shortcuts)).toEqual([]);
  });

  // `Mod-F` is in the library and in find, because these places never have the focus together.
  it('lets one key be in two places of the focus, and no other duplicate', () => {
    const entry = (id: string, keys: string, area: string) => ({ id, keys, area });
    const filter = entry('library.filter', 'Control+F', 'library');
    expect(clashes([filter, entry('find.open', 'Control+F', 'find')])).toEqual([]);
    expect(clashes([filter, entry('library.other', 'Control+F', 'library')])).toEqual([
      'library.filter library.other',
    ]);
    const app = entry('app.search', 'Control+Shift+F', 'app');
    expect(clashes([app, entry('find.open', 'Control+Shift+F', 'find')])).toEqual([
      'app.search find.open',
    ]);
    // Two fields of one area can share a key only when the list below names the two ids.
    const next = entry('find.next', 'F3 Enter', 'find');
    expect(clashes([next, entry('find.replaceOne', 'Enter', 'find')])).toEqual([]);
    expect(clashes([next, entry('find.other', 'Enter', 'find')])).toEqual(['find.next find.other']);
  });

  it('shows the guide area before the tour area, with the keys of the guide (006)', () => {
    // The list shows the areas in this order, and only the areas with a key.
    const shown = areas.filter((area) => shortcuts.some((entry) => entry.area === area));
    expect(shown.slice(shown.indexOf('method-pane'))).toEqual([
      'method-pane',
      'set-aside',
      'rewrite',
      'reorder',
      'find',
      'history',
      'guide',
      'tour',
    ]);
    const guide = shortcuts.filter((entry) => entry.area === 'guide').map((entry) => entry.keys);
    expect(guide).toEqual(['Alt+PageUp', 'Alt+PageDown', 'ArrowUp', 'ArrowDown', 'Enter']);
    expect(new Set(guide).size).toBe(guide.length);
    // The two step keys and the two app keys of the guide have no other command.
    for (const keys of [
      'Alt+PageUp',
      'Alt+PageDown',
      keysOf('app.guide'),
      keysOf('app.guideTab'),
    ]) {
      expect(listed.filter((other) => other === keys), keys).toHaveLength(1);
    }
  });

  it('has the three tour keys in the last area (007 contracts/tour-ui.md)', () => {
    expect(
      shortcuts.filter((entry) => entry.area === 'tour').map(({ id, keys }) => [id, keys]),
    ).toEqual([
      ['tour.next', 'PageDown'],
      ['tour.previous', 'PageUp'],
      ['tour.exit', 'Escape'],
    ]);
  });

  it('gives the keys of an id, and their display form', () => {
    expect(keysOf('editor.bold')).toBe('Control+B');
    expect(displayKeys('Control+Shift+Z Control+Y')).toBe('Ctrl+Shift+Z Ctrl+Y');
  });
});

describe('stopsSelectAll (FR-033)', () => {
  const press = (markup: string, init: KeyboardEventInit = { key: 'a', ctrlKey: true }) => {
    document.body.innerHTML = markup;
    let result: boolean | undefined;
    const target = document.body.querySelector('[data-at]') ?? document.body;
    target.addEventListener('keydown', (e) => (result = stopsSelectAll(e as KeyboardEvent)));
    target.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true }));
    return result;
  };

  it('stops Mod-A on the page, a button, and a list row', () => {
    expect(press('')).toBe(true);
    expect(press('<button data-at></button>')).toBe(true);
    expect(press('<nav data-pane="sheetList"><button data-at></button></nav>')).toBe(true);
    expect(press('<select data-at></select>')).toBe(true);
    expect(press('<button data-at></button>', { key: 'ش', code: 'KeyA', ctrlKey: true })).toBe(
      true,
    );
  });

  it('keeps Mod-A in a text field and in the editor', () => {
    expect(press('<input data-at />')).toBe(false);
    expect(press('<textarea data-at></textarea>')).toBe(false);
    expect(press('<div class="ProseMirror" data-at></div>')).toBe(false);
    expect(press('<div contenteditable="true"><p data-at></p></div>')).toBe(false);
    expect(press('<button data-at></button>', { key: 'a' })).toBe(false);
  });
});

describe('the word target key', () => {
  const event = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);

  it('is Mod-Alt-G, with each keyboard layout', () => {
    expect(keysOf('app.wordTarget')).toBe('Control+Alt+G');
    expect(isModAltKey(event({ key: 'g', ctrlKey: true, altKey: true }), 'g')).toBe(true);
    expect(isModAltKey(event({ key: '\u0644', code: 'KeyG', ctrlKey: true, altKey: true }), 'g')).toBe(
      true,
    );
    expect(isModAltKey(event({ key: 'g', ctrlKey: true }), 'g')).toBe(false);
  });
});

describe('Save for Later (FR-035)', () => {
  it('is Mod-Alt-S in the essay text', () => {
    const entry = shortcuts.find(({ id }) => id === 'editor.saveForLater');
    expect(entry).toMatchObject({ keys: 'Control+Alt+S', area: 'editor-text' });
  });
});

describe('the keys of find, history, and search (003 contracts/ui-shortcuts.md)', () => {
  it.each([
    ['app.search', 'Control+Shift+F', 'app'],
    ['find.open', 'Control+F', 'find'],
    ['find.openReplace', 'Control+H', 'find'],
    ['find.next', 'F3 Enter', 'find'],
    ['find.previous', 'Shift+F3 Shift+Enter', 'find'],
    ['find.replaceOne', 'Enter', 'find'],
    ['find.replaceAll', 'Control+Enter', 'find'],
    ['find.matchCase', 'Alt+C', 'find'],
    ['find.diacritics', 'Alt+D', 'find'],
    ['find.move', 'Tab Shift+Tab', 'find'],
    ['find.close', 'Escape', 'find'],
    ['history.save', 'Control+S', 'history'],
    ['history.pane', 'Control+5', 'history'],
    ['history.confirmSave', 'Enter', 'history'],
    ['history.cancelSave', 'Escape', 'history'],
    ['history.previous', 'ArrowUp', 'history'],
    ['history.next', 'ArrowDown', 'history'],
    ['history.preview', 'Enter', 'history'],
    ['history.rename', 'F2', 'history'],
    ['history.delete', 'Delete', 'history'],
    ['history.closePreview', 'Escape', 'history'],
    ['search.previous', 'ArrowUp', 'library'],
    ['search.next', 'ArrowDown', 'library'],
    ['search.open', 'Enter', 'library'],
    ['search.clear', 'Escape', 'library'],
    ['search.close', 'Escape', 'library'],
  ])('%s is %s in %s', (id, keys, area) => {
    expect(shortcuts.find((entry) => entry.id === id)).toMatchObject({ keys, area });
  });
});

describe('the library switcher key (009 research R14)', () => {
  it('is Mod-Alt-O in all places', () => {
    const entry = shortcuts.find(({ id }) => id === 'app.librarySwitcher');
    expect(entry).toMatchObject({
      keys: 'Control+Alt+O',
      area: 'app',
      label: 'libraries.switcher',
    });
  });
});
