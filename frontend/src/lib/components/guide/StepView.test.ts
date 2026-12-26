// The step frame and its actions (006 contracts/screens.md "Guide tab content").
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StepView from './StepView.svelte';

let component: Record<string, unknown> | undefined;
const actions = { onmarkdone: vi.fn(), onmarknotdone: vi.fn(), onskip: vi.fn(), onback: vi.fn() };

function show(props: Partial<Record<string, unknown>> = {}): void {
  component = mount(StepView, {
    target: document.body,
    props: { n: 4, id: 'outline', state: 'n', ...actions, ...props },
  });
  flushSync();
}

afterEach(() => {
  if (component) void unmount(component);
  component = undefined;
  document.body.innerHTML = '';
  vi.clearAllMocks();
});

const buttons = () => [...document.querySelectorAll('button')];
const names = () => buttons().map((button) => button.textContent!.trim());
const press = (name: string) => buttons().find((b) => b.textContent!.trim() === name)!.click();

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
});
