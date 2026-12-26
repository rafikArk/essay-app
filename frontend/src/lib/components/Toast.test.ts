import { flushSync, mount, unmount } from 'svelte';
import { writable } from 'svelte/store';
import { describe, expect, it, vi } from 'vitest';
import { showNotice } from '../ui/undoNotice';
import Toast from './Toast.svelte';

vi.mock('../api', () => ({}));

const buttons = () => [...document.querySelectorAll('button')].map((b) => b.textContent!.trim());

describe('Toast', () => {
  it.each([
    ['with Undo', () => {}, ['Undo', '']],
    ['with no Undo', null, ['']],
  ])('shows the message %s', (_, onundo, shown) => {
    const store = writable(showNotice(1, ''));
    const view = mount(Toast, {
      target: document.body,
      props: { store, onundo, message: 'history.saved' },
    });
    flushSync();
    expect(document.querySelector('[role="status"]')!.textContent).toContain('Version saved.');
    expect(buttons()).toEqual(shown);
    unmount(view);
  });
});
