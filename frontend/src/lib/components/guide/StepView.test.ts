// The step frame and its actions (006 contracts/screens.md "Guide tab content").
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../../i18n';
import { STEPS } from '../../guide/steps';
import StepView from './StepView.svelte';

let component: Record<string, unknown> | undefined;
const actions = {
  onmarkdone: vi.fn(),
  onmarknotdone: vi.fn(),
  onskip: vi.fn(),
  onback: vi.fn(),
};

function show(props: Partial<Record<string, unknown>> = {}): void {
  component = mount(StepView, {
    target: document.body,
    props: {
      n: 4,
      id: 'outline',
      state: 'n',
      wordTarget: null,
      ...actions,
      ...props,
    },
  });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = '';
  vi.clearAllMocks();
  setLanguage('en');
});

const buttons = () => [...document.querySelectorAll('button')];
const names = () => buttons().map((button) => button.textContent!.trim());
const press = (name: string) =>
  buttons()
    .find((b) => b.textContent!.trim() === name)!
    .click();

describe('step view', () => {
  it('has the number and the name of the step as its heading', () => {
    show();
    expect(document.querySelector('h3')!.textContent).toBe('Step 4: Outline');
  });

  it('gives Mark done, Skip, and Back, with one primary button', () => {
    show();
    expect(names()).toEqual(['Mark done', 'Skip', 'Back']);
    expect(document.querySelectorAll('button.primary')).toHaveLength(1);
    press('Mark done');
    press('Skip');
    press('Back');
    expect(actions.onmarkdone).toHaveBeenCalledOnce();
    expect(actions.onskip).toHaveBeenCalledOnce();
    expect(actions.onback).toHaveBeenCalledOnce();
  });

  it.each(['d', 's'])('gives Mark as not done on a step with the state %s', (state) => {
    show({ state });
    expect(names()).toEqual(['Mark as not done', 'Skip', 'Back']);
    press('Mark as not done');
    expect(actions.onmarknotdone).toHaveBeenCalledOnce();
  });

  it('disables Back on step 1', () => {
    show({ n: 1, id: 'topic' });
    press('Back');
    expect(buttons()[2].getAttribute('aria-disabled')).toBe('true');
    expect(actions.onback).not.toHaveBeenCalled();
  });

  it('disables each action when the writer cannot change the guide', () => {
    show({ readOnly: true });
    for (const button of buttons()) button.click();
    expect(buttons().map((b) => b.getAttribute('aria-disabled'))).toEqual(['true', 'true', 'true']);
    for (const action of Object.values(actions)) expect(action).not.toHaveBeenCalled();
  });

  const section = (label: string) =>
    [...document.querySelectorAll('h4')].find((h) => h.textContent === label)!.parentElement!;
  const textOf = (label: string) => section(label).querySelector('p')!.textContent;

  it('shows the goal, the actions, the numbers, and the done condition', () => {
    show();
    expect(textOf('Goal')).toBe('State your argument as a list of sentences.');
    expect([...section('What to do').querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      'Write one full sentence for each point of your answer.',
      'Put the points in the order of the argument.',
      'Above 1,000 words, add sub-items under the main items.',
    ]);
    expect(textOf('Numbers')).toBe('10 to 15 main items.');
    expect(textOf('Done when')).toBe('The outline has at least 10 main items.');
  });

  it('fills the placeholders from the word target', () => {
    show({ n: 2, id: 'length', wordTarget: 2001 });
    expect(textOf('Numbers')).toBe(
      'Draft target: 2,502 words. This is the target of 2,001 words plus one quarter.',
    );
  });

  it('proposes a word target when the essay has none', () => {
    show({ n: 2, id: 'length' });
    expect(textOf('Numbers')).toBe(
      'The essay has no word target. For {target} words, the draft target is {draft} words.'
        .replace('{target}', '1,000')
        .replace('{draft}', '1,250'),
    );
  });

  it.each(STEPS)('leaves no placeholder in step $n, in both languages', ({ n, id }) => {
    for (const lang of ['en', 'ar'] as const) {
      setLanguage(lang);
      show({ n, id, wordTarget: 3000 });
      const text = document.querySelector('.step-view')!.textContent!;
      expect(document.querySelectorAll('h4')).toHaveLength(4);
      expect(text).not.toMatch(/[{}]|guide\./);
      void unmount(component!);
      component = undefined;
      document.body.innerHTML = '';
    }
  });
});

describe('step view, rebuild (step 8)', () => {
  const onstart = vi.fn();
  const rebuild = (props: object = {}) =>
    show({ n: 8, id: 'rebuild', rebuild: { again: false, disabled: false, onstart, ...props } });
  const dialog = () => document.querySelector('dialog');
  const inDialog = (name: string) =>
    [...dialog()!.querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!;

  it('starts the rebuild only after the confirmation', () => {
    rebuild();
    press('Start the rebuild');
    flushSync();
    expect(dialog()!.textContent).toContain('read-only copy');
    expect(document.activeElement).toBe(inDialog('Cancel'));
    inDialog('Cancel').click();
    flushSync();
    expect(dialog()).toBeNull();
    expect(onstart).not.toHaveBeenCalled();

    press('Start the rebuild');
    flushSync();
    inDialog('Start rebuild').click();
    flushSync();
    expect(dialog()).toBeNull();
    expect(onstart).toHaveBeenCalledOnce();
  });

  it('names a later rebuild, and does nothing when it cannot start', () => {
    rebuild({ again: true, disabled: true });
    press('Start a new rebuild');
    flushSync();
    expect(dialog()).toBeNull();
  });
});

describe('finished test on step 9', () => {
  const finish = (changes: object = {}) => ({
    question: false,
    better: false,
    disabled: false,
    onanswer: vi.fn(),
    onstep: vi.fn(),
    done: false,
    onremove: vi.fn(),
    ...changes,
  });

  it('asks the question with two answers', () => {
    const part = finish({ question: true });
    show({ n: 9, id: 'finished', finish: part });
    expect(document.body.textContent).toContain('Is the new version clearly better?');
    press('Clearly better');
    press('Not clearly better');
    expect(part.onanswer.mock.calls).toEqual([[true], [false]]);
    expect(document.querySelectorAll('button.primary')).toHaveLength(1);
  });

  it('offers step 6 and step 7 after a better version', () => {
    const part = finish({ better: true });
    show({ n: 9, id: 'finished', finish: part });
    press('Step 6: Edit');
    press('Step 7: Rewrite and reorder');
    expect(part.onstep.mock.calls).toEqual([[6], [7]]);
    expect(names()).not.toContain('Clearly better');
  });

  it('shows Finished with the button that removes the mark', () => {
    const part = finish({ done: true });
    show({ n: 9, id: 'finished', finish: part });
    expect(document.querySelector('.finished')!.textContent!.trim()).toBe('Finished');
    press('Remove finished mark');
    expect(part.onremove).toHaveBeenCalledOnce();
  });

  it('keeps the finished mark on a view-only essay', () => {
    const part = finish({ done: true, disabled: true });
    show({ n: 9, id: 'finished', finish: part });
    press('Remove finished mark');
    expect(part.onremove).not.toHaveBeenCalled();
  });

  it('gives no answer on a view-only essay', () => {
    const part = finish({ question: true, disabled: true });
    show({ n: 9, id: 'finished', finish: part });
    press('Clearly better');
    expect(part.onanswer).not.toHaveBeenCalled();
  });
});
