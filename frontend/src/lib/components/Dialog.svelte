<!--
  A modal dialog (docs/design/components.md "Dialog"). It puts the focus on the `data-autofocus` part,
  keeps it inside, and returns it to the opener (FR-030).
-->
<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import type { HTMLDialogAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLDialogAttributes, 'oncancel'> {
    width: 'confirm' | 'form';
    /** The writer pressed `Escape`. The parent removes the dialog. */
    oncancel: () => void;
    children: Snippet;
  }

  let { width, oncancel, children, ...rest }: Props = $props();

  let dialog: HTMLDialogElement;

  function keepInside(event: KeyboardEvent): void {
    // With Shift, WebKitGTK can give another `key` for the Tab key.
    if (event.key !== 'Tab' && event.code !== 'Tab') return;
    const parts = [
      ...dialog.querySelectorAll<HTMLElement>(
        'button, input, select, textarea, [href], [tabindex="0"]',
      ),
    ].filter((part) => !part.matches(':disabled'));
    const edge = parts.at(event.shiftKey ? 0 : -1);
    if (document.activeElement !== edge) return;
    event.preventDefault();
    parts.at(event.shiftKey ? -1 : 0)?.focus();
  }

  onMount(() => {
    const opener = document.activeElement;
    // jsdom has no showModal.
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    const first = dialog.querySelector<HTMLElement>('[data-autofocus]');
    if (first instanceof HTMLInputElement) first.select();
    first?.focus();
    return () => {
      // A modal dialog that is still open blocks the focus.
      dialog.close?.();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  });
</script>

<dialog
  {...rest}
  bind:this={dialog}
  class={width}
  onkeydown={keepInside}
  oncancel={(event) => {
    event.preventDefault();
    oncancel();
  }}
>
  {@render children()}
</dialog>

<style>
  dialog {
    box-sizing: border-box;
    max-inline-size: calc(100% - var(--space-8));
    padding: var(--space-6);
    border: 0;
    border-radius: var(--radius-large);
    background: var(--color-surface-page);
    color: var(--color-text);
    box-shadow: var(--shadow-dialog);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
    overflow-wrap: anywhere;
  }

  .confirm {
    inline-size: var(--size-dialog-confirm);
  }

  .form {
    inline-size: var(--size-dialog-form);
  }

  dialog::backdrop {
    background: var(--color-backdrop);
  }

  dialog :global(h2) {
    margin-block: 0 var(--space-3);
    font-size: var(--text-body);
    font-weight: 700;
    line-height: var(--line-body);
  }

  /* The block-end row of buttons. Its order mirrors with the interface direction. */
  dialog :global(.actions) {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    justify-content: flex-end;
    margin-block-start: var(--space-6);
  }
</style>
