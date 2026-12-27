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
      'guide',
    ]);
    for (const area of areas) {
      expect(en[`shortcuts.area.${area}`], area).toBeTruthy();
      expect(ar[`shortcuts.area.${area}`], area).toBeTruthy();
    }
  });

  it('gives each id and each key to one command', () => {
    const ids = shortcuts.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    // A key can have one command for each place of the focus.
    for (const area of areas) {
      const inArea = shortcuts
        .filter((entry) => entry.area === area)
        .flatMap((entry) => entry.keys.split(' '))
        // In the library and in the text, one area has one command for each of these.
        .filter((keys) => keys !== 'Escape' && keys !== 'Control+Z');
      expect(new Set(inArea).size, area).toBe(inArea.length);
    }
    // An app key works in all places, so no other command has it.
    for (const app of shortcuts.filter((entry) => entry.area === 'app')) {
      if (app.keys === 'Escape') continue;
      expect(listed.filter((keys) => keys === app.keys), app.id).toHaveLength(1);
    }
  });

  it('shows the guide area last, with the keys of the guide (006)', () => {
    // The list shows the areas in this order, and only the areas with a key.
    const shown = areas.filter((area) => shortcuts.some((entry) => entry.area === area));
    expect(shown.slice(shown.indexOf('method-pane'))).toEqual([
      'method-pane',
      'set-aside',
      'rewrite',
      'reorder',
      'guide',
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
