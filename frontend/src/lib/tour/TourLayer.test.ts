import { flushSync, mount, unmount } from 'svelte';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../i18n';
import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import TourLayer from './TourLayer.svelte';
import { steps, stepTextKeys, type Prepared } from './steps';

const fake = vi.hoisted(() => ({
  set: null as unknown as (value: object) => void,
  next: vi.fn(),
  back: vi.fn(),
  exit: vi.fn(),
  finish: vi.fn(),
  skipSection: vi.fn(),
  setTourLanguage: vi.fn(),
}));

vi.mock('./tour', async () => {
  const { writable } = await import('svelte/store');
  const tour = writable<object>({ phase: 'idle', index: 0, prepared: null });
  fake.set = tour.set;
  const { set, ...commands } = fake;
  return { tour, ...commands };
});

/** The order of the `showModal()` and `close()` calls. */
const modal: string[] = [];
let resized: () => void;

beforeAll(() => {
  // jsdom has no layout and no modal dialog. An element gives its box in `data-box`.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y, width, height] = (this.getAttribute('data-box') ?? '0,0,0,0')
      .split(',')
      .map(Number);
    return new DOMRect(x, y, width, height);
  });
  const sizes = { clientWidth: 800, clientHeight: 600, offsetWidth: 360, offsetHeight: 200 };
  for (const [name, value] of Object.entries(sizes))
    Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value });
  const proto = HTMLDialogElement.prototype;
  proto.showModal = function () {
    modal.push(`show ${this.dataset.name ?? 'tour'}`);
    this.setAttribute('open', '');
  };
  proto.close = function () {
    modal.push(`close ${this.dataset.name ?? 'tour'}`);
    this.removeAttribute('open');
    queueMicrotask(() => this.dispatchEvent(new Event('close')));
  };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  for (const name of ['clientWidth', 'clientHeight', 'offsetWidth', 'offsetHeight'])
    delete (HTMLElement.prototype as unknown as Record<string, unknown>)[name];
});

let view: object;
beforeEach(() => {
  view = mount(TourLayer, { target: document.body });
  flushSync();
});
afterEach(() => {
  unmount(view);
  fake.set({ phase: 'idle', index: 0, prepared: null });
  setLanguage('en');
  document.body.innerHTML = '';
  modal.length = 0;
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

/** Waits for the tick and the animation frame of a move. */
async function settle() {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
  flushSync();
}

async function show(id: string, prepared: Prepared = { ok: true }) {
  fake.set({ phase: 'showing', index: steps.findIndex((s) => s.id === id), prepared });
  flushSync();
  await settle();
}

function target(id: string, box: string): HTMLElement {
  const element = document.body.appendChild(document.createElement('div'));
  element.dataset.tour = id;
  element.dataset.box = box;
  return element;
}

const layer = () => document.querySelector<HTMLDialogElement>('dialog[data-tour-layer]')!;
const ring = () => layer().querySelector<HTMLElement>('.ring')!;
const card = () => layer().querySelector<HTMLElement>('.tour-card')!;
const boxOf = (element: HTMLElement) =>
  ['left', 'top', 'width', 'height'].map((name) => element.style.getPropertyValue(name));
const next = () => card().querySelector<HTMLElement>('[data-autofocus]')!;
const press = (key: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event;
};

describe('stepTextKeys', () => {
  const step = steps.find((s) => s.id === 'transfer.export')!;

  it('gives the title and the body of the step', () => {
    expect(stepTextKeys(step, { ok: true })).toEqual({
      title: 'tour.step.transfer.export.title',
      body: 'tour.step.transfer.export.body',
    });
  });

  it('gives the missing text with no content (FR-013)', () => {
    expect(stepTextKeys(step, { ok: false, fallback: [] }).body).toBe(
      'tour.step.transfer.export.missing',
    );
  });

  it('gives the variant text', () => {
    const variant = { ...step, variant: () => 'noPdf' };
    expect(stepTextKeys(variant, { ok: true }).body).toBe('tour.step.transfer.export.noPdf');
  });
});

describe('TourLayer', () => {
  it('shows nothing while the tour does not show', () => {
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('opens a modal dialog with the focus on Next, named by the card', async () => {
    await show('start.welcome');
    expect(modal).toEqual(['show tour']);
    expect(document.activeElement).toBe(next());
    const named = (attribute: string) =>
      document.getElementById(layer().getAttribute(attribute)!)?.className;
    expect(named('aria-labelledby')).toContain('title');
    expect(named('aria-describedby')).toContain('description');
  });

  it('dims the whole window on step 1, with the card in the middle', async () => {
    await show('start.welcome');
    expect(ring().hidden).toBe(true);
    expect(layer().classList.contains('dim')).toBe(true);
    expect(boxOf(card()).slice(0, 2)).toEqual(['220px', '200px']);
  });

  it('puts one ring over the box of all targets, and the card beside it', async () => {
    target('toolbar', '100,10,200,40');
    target('editor', '100,60,400,100');
    await show('writing.editor');
    expect(ring().hidden).toBe(false);
    expect(boxOf(ring())).toEqual(['96px', '6px', '408px', '158px']);
    expect(layer().classList.contains('dim')).toBe(false);
    expect(boxOf(card()).slice(0, 2)).toEqual(['96px', '172px']);
  });

  it('takes the elements that `prepare` gives', async () => {
    const block = target('', '10,10,50,20');
    await show('writing.mixed', { ok: true, elements: [block] });
    expect(boxOf(ring())).toEqual(['6px', '6px', '58px', '28px']);
  });

  it('points at the fallback control with no content', async () => {
    target('import-button', '10,10,50,20');
    target('export-dialog', '300,300,50,20');
    await show('transfer.export', { ok: false, fallback: ['import-button'] });
    expect(boxOf(ring())).toEqual(['6px', '6px', '58px', '28px']);
  });

  it('shows the card in the middle when no target is visible', async () => {
    target('library', '0,0,0,0');
    await show('writing.library');
    expect(ring().hidden).toBe(true);
    expect(boxOf(card()).slice(0, 2)).toEqual(['220px', '200px']);
  });

  it('moves the ring one frame after a resize', async () => {
    const element = target('library', '10,10,50,20');
    await show('writing.library');
    element.dataset.box = '30,10,50,20';
    resized();
    expect(ring().style.left).toBe('6px');
    await settle();
    expect(ring().style.left).toBe('26px');
    element.dataset.box = '40,10,50,20';
    window.dispatchEvent(new Event('resize'));
    await settle();
    expect(ring().style.left).toBe('36px');
  });

  it('runs the tour keys, and no key reaches the app', async () => {
    const app = vi.fn();
    window.addEventListener('keydown', app);
    await show('writing.library');
    expect(press('PageDown').defaultPrevented).toBe(true);
    expect(press('PageUp').defaultPrevented).toBe(true);
    expect(fake.next).toHaveBeenCalledOnce();
    expect(fake.back).toHaveBeenCalledOnce();
    // The default of `Escape` gives the `cancel` event.
    expect(press('Escape').defaultPrevented).toBe(false);
    expect(press('a', { ctrlKey: true, code: 'KeyA' }).defaultPrevented).toBe(true);
    press('PageDown', { ctrlKey: true });
    expect(fake.next).toHaveBeenCalledOnce();
    expect(app).not.toHaveBeenCalled();
    window.removeEventListener('keydown', app);
  });

  it('keeps Tab inside the card', async () => {
    await show('writing.library');
    const buttons = [...card().querySelectorAll('button')];
    buttons.at(-1)!.focus();
    expect(press('Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(buttons[0]);
    expect(press('Tab', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(buttons.at(-1));
  });

  it('exits at `cancel` and keeps the dialog for the tour state', async () => {
    await show('writing.library');
    const event = new Event('cancel', { cancelable: true });
    layer().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(fake.exit).toHaveBeenCalledOnce();
    expect(layer().open).toBe(true);
  });

  it('runs one command for each card button', async () => {
    await show('writing.library');
    const click = (name: string) =>
      [...card().querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!.click();
    for (const key of ['tour.next', 'tour.back', 'tour.skipSection', 'tour.exit'] as const)
      click(en[key]);
    click(en['tour.language']);
    expect(fake.next).toHaveBeenCalledOnce();
    expect(fake.back).toHaveBeenCalledOnce();
    expect(fake.skipSection).toHaveBeenCalledOnce();
    expect(fake.exit).toHaveBeenCalledOnce();
    expect(fake.setTourLanguage).toHaveBeenCalledWith('ar');
    await show(steps.at(-1)!.id);
    click(en['tour.finish']);
    expect(fake.finish).toHaveBeenCalledOnce();
  });

  it('says the step and the section in a live region (FR-011)', async () => {
    await show('writing.library');
    const live = () => layer().querySelector('[role="status"]')!.textContent;
    expect(live()).toBe(`Step 2 of 22, ${en['tour.section.writing']}`);
    setLanguage('ar');
    flushSync();
    expect(live()).toContain(ar['tour.section.writing']);
  });

  it('opens again over an app dialog, and `close` does not exit (research R3)', async () => {
    await show('comfort.settings');
    const app = document.body.appendChild(document.createElement('dialog'));
    app.dataset.name = 'app';
    app.innerHTML = '<button>Close</button>';
    app.showModal();
    app.querySelector('button')!.focus();
    await settle();
    expect(modal).toEqual(['show tour', 'show app', 'close tour', 'show tour']);
    expect(document.activeElement).toBe(next());
    expect(fake.exit).not.toHaveBeenCalled();
  });

  // WebKitGTK ignores `focus()` in a dialog until a frame after its new `showModal()`.
  it('puts the focus on Next after the new open is complete (FR-011)', async () => {
    await show('comfort.settings');
    const dialog = layer();
    const button = next();
    const focus = button.focus.bind(button);
    const showModal = dialog.showModal;
    dialog.showModal = function () {
      showModal.call(this);
      let inert = true;
      requestAnimationFrame(() => (inert = false));
      button.focus = () => void (inert || focus());
      dialog.tabIndex = -1;
      dialog.focus();
    };
    const app = document.body.appendChild(document.createElement('dialog'));
    app.dataset.name = 'app';
    showModal.call(app);
    await settle();
    expect(document.activeElement).toBe(button);
  });

  it('opens again at a step change while an app dialog is open', async () => {
    const app = document.body.appendChild(document.createElement('dialog'));
    app.setAttribute('open', '');
    await show('comfort.settings');
    expect(modal).toEqual(['show tour', 'close tour', 'show tour']);
  });

  it('closes its dialog at the end of the tour', async () => {
    await show('writing.library');
    fake.set({ phase: 'exiting', index: 1, prepared: { ok: true } });
    flushSync();
    expect(layer().open).toBe(true);
    fake.set({ phase: 'idle', index: 0, prepared: null });
    flushSync();
    expect(document.querySelector('dialog')).toBeNull();
    expect(modal).toEqual(['show tour', 'close tour']);
  });

  it('has no probe in a normal build', async () => {
    await show('writing.library');
    expect(layer().textContent).not.toContain('tour-probe');
  });

  it('writes the boxes of the card and the ring for the capture tool', async () => {
    vi.stubEnv('VITE_TOUR_PROBE', '1');
    unmount(view);
    view = mount(TourLayer, { target: document.body });
    target('library', '10,10,50,20');
    await show('writing.library');
    expect(layer().querySelector('.probe')!.textContent).toBe(
      'tour-probe card=8,42,360,200 ring=6,6,58,28',
    );
  });
});
