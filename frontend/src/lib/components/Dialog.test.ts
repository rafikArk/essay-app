import { createRawSnippet, flushSync, mount, unmount } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setLanguage } from '../i18n';
import ConfirmDialog from './ConfirmDialog.svelte';
import Dialog from './Dialog.svelte';

let opener: HTMLButtonElement;

beforeEach(() => {
  opener = document.body.appendChild(document.createElement('button'));
  opener.focus();
});

afterEach(() => {
  setLanguage('en');
  document.body.innerHTML = '';
});

const target = () => document.body.appendChild(document.createElement('div'));

function confirm() {
  const calls = { confirm: vi.fn(), cancel: vi.fn() };
  const dialog = mount(ConfirmDialog, {
    target: target(),
    props: {
      title: 'Delete “First” forever?',
      message: 'You cannot undo this action.',
      confirmLabel: 'Delete forever',
      cancelLabel: 'Cancel',
      onconfirm: calls.confirm,
      oncancel: calls.cancel,
    },
  });
  flushSync();
  return { calls, dialog };
}

const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('dialog button')];
const tab = (shiftKey = false) =>
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true }),
  );

describe('ConfirmDialog', () => {
  it('puts Cancel, then the confirm button that names a destructive action (FR-023)', () => {
    const { dialog } = confirm();
    expect(buttons().map((b) => b.textContent!.trim())).toEqual(['Cancel', 'Delete forever']);
    expect(buttons().map((b) => b.className.split(' ')[0])).toEqual(['secondary', 'danger']);
    unmount(dialog);
  });

  it('is named and described by its own title and message', () => {
    const { dialog } = confirm();
    const element = document.querySelector('dialog')!;
    const text = (name: string) =>
      document.getElementById(element.getAttribute(name)!)!.textContent;
    expect(element.getAttribute('role')).toBe('alertdialog');
    expect(text('aria-labelledby')).toBe('Delete “First” forever?');
    expect(text('aria-describedby')).toBe('You cannot undo this action.');
    unmount(dialog);
  });

  it('starts on Cancel and returns the focus to the opener (FR-026, FR-030)', () => {
    const { dialog } = confirm();
    expect(document.activeElement).toBe(buttons()[0]);
    unmount(dialog);
    expect(document.activeElement).toBe(opener);
  });

  it('cancels on Escape, with no confirm', () => {
    const { calls, dialog } = confirm();
    const event = new Event('cancel', { cancelable: true });
    document.querySelector('dialog')!.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(calls.cancel).toHaveBeenCalledOnce();
    expect(calls.confirm).not.toHaveBeenCalled();
    unmount(dialog);
  });

  it('keeps the focus inside (FR-030)', () => {
    const { dialog } = confirm();
    const [cancel, danger] = buttons();
    tab(true);
    expect(document.activeElement).toBe(danger);
    tab();
    expect(document.activeElement).toBe(cancel);
    unmount(dialog);
  });

  it('keeps the focus inside for a Shift-Tab that WebKitGTK does not name', () => {
    const { dialog } = confirm();
    const [cancel, danger] = buttons();
    const init = { key: 'Unidentified', code: 'Tab', shiftKey: true, bubbles: true };
    cancel.dispatchEvent(new KeyboardEvent('keydown', init));
    expect(document.activeElement).toBe(danger);
    unmount(dialog);
  });

  it('keeps the focus when the language or the theme changes', () => {
    const { dialog } = confirm();
    const focused = document.activeElement;
    setLanguage('ar');
    document.documentElement.dataset.theme = 'dark';
    flushSync();
    expect(document.activeElement).toBe(focused);
    unmount(dialog);
  });
});

describe('Dialog', () => {
  it('selects the text of a first field, and has the width of its kind', () => {
    const dialog = mount(Dialog, {
      target: target(),
      props: {
        width: 'form',
        oncancel: () => {},
        children: createRawSnippet(() => ({
          render: () => '<input data-autofocus value="abc" />',
        })),
      },
    });
    flushSync();
    const input = document.querySelector('input')!;
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 3]);
    expect(document.querySelector('dialog')!.className).toContain('form');
    unmount(dialog);
  });
});
