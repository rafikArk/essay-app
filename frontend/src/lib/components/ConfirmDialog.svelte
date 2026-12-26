<!-- A modal question with two answers. Escape and the focused button keep the current state. -->
<script lang="ts">
  import { onMount } from 'svelte';

  let {
    title,
    message,
    confirmLabel,
    cancelLabel,
    onconfirm,
    oncancel,
  }: {
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
    onconfirm: () => void;
    oncancel: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let cancel: HTMLButtonElement;

  onMount(() => {
    // jsdom has no showModal.
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    cancel.focus();
  });
</script>

<dialog
  bind:this={dialog}
  role="alertdialog"
  aria-labelledby="confirm-title"
  aria-describedby="confirm-message"
  oncancel={(event) => {
    event.preventDefault();
    oncancel();
  }}
>
  <h2 id="confirm-title">{title}</h2>
  <p id="confirm-message">{message}</p>
  <div class="actions">
    <button type="button" bind:this={cancel} onclick={oncancel}>{cancelLabel}</button>
    <button type="button" class="danger" onclick={onconfirm}>{confirmLabel}</button>
  </div>
</dialog>

<style>
  dialog {
    max-inline-size: 28rem;
    padding: var(--space-6);
    border: 1px solid var(--color-separator);
    border-radius: var(--radius-medium);
    background: var(--color-surface-raised);
    color: var(--color-text);
    box-shadow: var(--shadow-raised);
  }

  h2 {
    margin-block-start: 0;
    font-size: var(--text-body);
    line-height: var(--line-body);
  }

  .actions {
    display: flex;
    gap: var(--space-2);
    justify-content: flex-end;
  }

  .danger {
    color: var(--color-danger);
  }
</style>
