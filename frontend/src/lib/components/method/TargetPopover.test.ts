import { flushSync, mount, unmount } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import TargetPopover from './TargetPopover.svelte';

function show(target: number | null, readOnly = false) {
  const root = document.body.appendChild(document.createElement('div'));
  const onchange = vi.fn();
  const opener = root.appendChild(document.createElement('button'));
  const app = mount(TargetPopover, {
    target: root,
    props: { opener, target, words: 640, readOnly, onchange, onclose: () => {} },
  });
  flushSync();
  const input = root.querySelector('input')!;
  function type(value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector('form')!.requestSubmit();
    flushSync();
  }
  const done = () => {
    unmount(app);
    root.remove();
  };
  return { root, input, type, onchange, done };
}

describe('TargetPopover', () => {
  it('sets a target', () => {
    const { root, type, onchange, done } = show(null);
    expect(root.textContent).not.toContain('Draft target');
    expect(root.querySelector('.remove')).toBeNull();
    type('1000');
    expect(onchange).toHaveBeenCalledWith({ wordTarget: 1000 });
    done();
  });

  it('refuses a value outside 1 to 1,000,000', () => {
    const { root, input, type, onchange, done } = show(null);
    for (const value of ['0', '1000001', 'x']) type(value);
    expect(onchange).not.toHaveBeenCalled();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    done();
  });

  it('shows the draft target and the progress, and removes the target', () => {
    const { root, input, onchange, done } = show(1000);
    expect(input.value).toBe('1,000');
    expect(root.textContent).toContain('Draft target: 1,250 words');
    expect(root.textContent).toContain('Final: 640 / 1,000 words');
    expect(root.textContent).toContain('Draft: 640 / 1,250 words');
    root.querySelector<HTMLButtonElement>('.remove')!.click();
    expect(onchange).toHaveBeenCalledWith({ clearWordTarget: true });
    done();
  });

  it('changes nothing in the trash', () => {
    const { root, input, type, onchange, done } = show(1000, true);
    expect(input.readOnly).toBe(true);
    for (const button of root.querySelectorAll<HTMLButtonElement>('.actions button')) {
      expect(button.disabled).toBe(true);
    }
    type('5');
    expect(onchange).not.toHaveBeenCalled();
    done();
  });
});
