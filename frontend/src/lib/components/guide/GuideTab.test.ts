// The Guide tab (006 contracts/screens.md "Guide tab content", FR-001, FR-004 to FR-012).
import { flushSync, mount, tick, unmount } from 'svelte';
import { get, type Writable } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GuideState, StatePatch } from '../../api';
import { settings } from '../../stores/settings';
import { current } from '../../stores/sheet';
import { methodPane } from '../../stores/ui';
import GuideTab from './GuideTab.svelte';

const fake = vi.hoisted(() => ({
  state: {} as Record<string, unknown>,
  patches: [] as unknown[],
  settingsPatches: [] as unknown[],
}));

vi.mock('../../api', () => ({
  getGuide: async () => ({ ...fake.state }),
  saveGuide: async (_id: number, patch: StatePatch) => {
    fake.patches.push(patch);
    Object.assign(fake.state, patch);
    return { ...fake.state };
  },
  saveReadingList: async () => 0,
  listRebuilds: async () => [],
}));

vi.mock('../../stores/settings', async () => {
  const { writable } = await import('svelte/store');
  const settings = writable({ guideIntroSeen: true });
  return {
    settings,
    updateSettings: async (patch: object) => {
      fake.settingsPatches.push(patch);
      settings.update((old) => ({ ...old, ...patch }));
    },
  };
});

vi.mock('../../stores/library', () => ({ report: () => {} }));

vi.mock('../../stores/sheet', async () => {
  const { writable } = await import('svelte/store');
  return {
    current: writable(null),
    locked: writable(false),
    addFlusher: () => {},
    flush: async () => {},
  };
});

let component: Record<string, unknown> | undefined;

const settle = async () => {
  await new Promise((done) => setTimeout(done));
  await tick();
  flushSync();
};

async function show(changes: Partial<GuideState> = {}, trashed = false): Promise<void> {
  fake.state = {
    sheetId: 1,
    enabled: true,
    currentStep: 4,
    stepStates: 'dddnnnnnn',
    readingList: '',
    rebuildPhase: null,
    ...changes,
  };
  current.set({ id: 1, trashed, topic: '', wordTarget: null } as never);
  component = mount(GuideTab, { target: document.body });
  await settle();
}

beforeEach(() => methodPane.set({ open: true, tab: 'outline' }));

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  current.set(null);
  fake.patches = [];
  fake.settingsPatches = [];
  (settings as Writable<object>).set({ guideIntroSeen: true });
  document.body.innerHTML = '';
});

const buttons = () => [...document.querySelectorAll('button')];
const button = (name: string) =>
  buttons().find((b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === name);
const heading = () => document.querySelector('h3')?.textContent;
const menuItems = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];

async function press(name: string): Promise<void> {
  button(name)!.click();
  await settle();
}

async function choose(name: string): Promise<void> {
  await press('Guide actions');
  menuItems()
    .find((item) => item.textContent!.trim() === name)!
    .click();
  await settle();
}

describe('guide tab', () => {
  it('shows the header, the nine steps, and the current step', async () => {
    await show();
    expect(document.querySelector('h2')!.textContent!.trim()).toBe('Guide');
    expect(document.querySelectorAll('ol li')).toHaveLength(9);
    expect(heading()).toBe('Step 4: Outline');
  });

  it('marks a step done and goes to the next one', async () => {
    await show();
    await press('Mark done');
    expect(fake.patches).toEqual([{ stepStates: 'ddddnnnnn', currentStep: 5 }]);
    expect(heading()).toBe('Step 5: First draft');
  });

  it('skips a step, goes back, and marks it as not done', async () => {
    await show();
    await press('Skip');
    await press('Back');
    expect(heading()).toBe('Step 4: Outline');
    await press('Mark as not done');
    expect(fake.state.stepStates).toBe('dddnnnnnn');
    expect(heading()).toBe('Step 4: Outline');
  });

  it('opens a step from the list with no state change', async () => {
    await show();
    await press('2. Length, Done');
    expect(fake.patches).toEqual([{ currentStep: 2 }]);
    expect(heading()).toBe('Step 2: Length');
  });

  it('opens the previous and the next step with Alt and the page keys', async () => {
    await show();
    const key = async (name: string) => {
      const from = document.querySelector('h3')!;
      from.dispatchEvent(new KeyboardEvent('keydown', { key: name, altKey: true, bubbles: true }));
      await settle();
    };
    await key('PageDown');
    await key('PageUp');
    await key('PageUp');
    expect(fake.patches).toEqual([{ currentStep: 5 }, { currentStep: 4 }, { currentStep: 3 }]);
    expect(fake.state.stepStates).toBe('dddnnnnnn');
  });

  it('turns the guide off and on', async () => {
    await show();
    await choose('Turn off guide');
    expect(document.querySelector('ol')).toBeNull();
    expect(document.body.textContent).toContain('The guide is off');
    expect(button('Turn on guide')!.getAttribute('aria-keyshortcuts')).toBe('Control+Shift+G');
    await press('Turn on guide');
    expect(heading()).toBe('Step 4: Outline');
  });

  it('hides the guide and keeps it on', async () => {
    await show();
    await choose('Hide guide');
    expect(get(methodPane).open).toBe(false);
    expect(fake.patches).toEqual([]);
  });

  it('disables the actions of an essay in the trash', async () => {
    await show({}, true);
    await press('Mark done');
    await press('2. Length, Done');
    await press('Guide actions');
    const off = menuItems().find((item) => item.textContent!.trim() === 'Turn off guide')!;
    expect(off.getAttribute('aria-disabled')).toBe('true');
    expect(button('Skip')!.getAttribute('aria-disabled')).toBe('true');
    expect(fake.patches).toEqual([]);
  });

  it('gives no turn-on action for an essay in the trash', async () => {
    await show({ enabled: false }, true);
    expect(document.body.textContent).toContain('The guide is off');
    expect(button('Turn on guide')).toBeUndefined();
  });
});

describe('the "Before you start" note', () => {
  const note = () => document.querySelector('dialog');
  const notSeen = () => (settings as Writable<object>).set({ guideIntroSeen: false });

  it('shows with the guide on, until the writer closes it', async () => {
    notSeen();
    await show();
    expect(note()!.querySelector('h2')!.textContent).toBe('Before you start');
    expect(note()!.querySelectorAll('li')).toHaveLength(5);
    await press('Close');
    expect(note()).toBeNull();
    expect(fake.settingsPatches).toEqual([{ guideIntroSeen: true }]);
  });

  it('closes with Escape, and the flag is set', async () => {
    notSeen();
    await show();
    note()!.dispatchEvent(new Event('cancel', { cancelable: true }));
    await settle();
    expect(note()).toBeNull();
    expect(fake.settingsPatches).toEqual([{ guideIntroSeen: true }]);
  });

  it('does not show again after the writer saw it', async () => {
    await show();
    expect(note()).toBeNull();
  });

  it('does not show with the guide off', async () => {
    notSeen();
    await show({ enabled: false });
    expect(note()).toBeNull();
  });

  it('opens again from the menu, also for a view-only essay', async () => {
    await show({}, true);
    await choose('Before you start');
    expect(note()).not.toBeNull();
    await press('Close');
    expect(note()).toBeNull();
    expect(fake.settingsPatches).toEqual([]);
  });
});

it('shows the reading list field in step 3 only (006 FR-022)', async () => {
  await show({ currentStep: 3, readingList: 'A book' });
  expect(document.querySelector('textarea')!.value).toBe('A book');
  void unmount(component!);
  document.body.innerHTML = '';
  current.set(null);
  await show({ currentStep: 4 });
  expect(document.querySelector('textarea')).toBeNull();
});

// Start again (FR-009).
const chooseRestart = async () => {
  button('Guide actions')!.click();
  await settle();
  menuItems()
    .find((item) => item.textContent!.trim() === 'Start again')!
    .click();
  await settle();
};
const dialog = () => document.querySelector('[role="alertdialog"]');

it('asks before it starts the guide again, with the focus on Cancel', async () => {
  await show();
  await chooseRestart();
  expect(dialog()!.textContent).toContain('essay, outline, notes, and versions stay');
  expect(document.activeElement?.textContent!.trim()).toBe('Cancel');
  button('Cancel')!.click();
  await settle();
  expect(dialog()).toBeNull();
  expect(fake.patches).toEqual([]);
});

it('starts the guide again with one change of the guide only', async () => {
  await show();
  await chooseRestart();
  const confirm = dialog()!.querySelectorAll('button')[1];
  expect(confirm.className).toContain('primary');
  confirm.click();
  await settle();
  expect(dialog()).toBeNull();
  expect(fake.patches).toEqual([{ restart: true }]);
});

it('cannot start again in the trash', async () => {
  await show({}, true);
  button('Guide actions')!.click();
  await settle();
  const item = menuItems().find((found) => found.textContent!.trim() === 'Start again')!;
  expect(item.getAttribute('aria-disabled')).toBe('true');
});
