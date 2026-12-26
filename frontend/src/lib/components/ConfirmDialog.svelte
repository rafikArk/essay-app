<!-- A modal question before an action that changes or removes data. Escape and the first focus keep the state. -->
<script lang="ts">
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';

  let {
    title,
    message,
    confirmLabel,
    cancelLabel,
    confirmVariant = 'danger',
    onconfirm,
    oncancel,
  }: {
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
    /** "primary" for an action that the writer can reverse. */
    confirmVariant?: 'danger' | 'primary';
    onconfirm: () => void;
    oncancel: () => void;
  } = $props();

  const id = $props.id();
</script>

<Dialog
  width="confirm"
  role="alertdialog"
  aria-labelledby="{id}-title"
  aria-describedby="{id}-message"
  {oncancel}
>
  <h2 id="{id}-title">{title}</h2>
  <p id="{id}-message">{message}</p>
  <div class="actions">
    <Button data-autofocus onclick={oncancel}>{cancelLabel}</Button>
    <Button variant={confirmVariant} onclick={onconfirm}>{confirmLabel}</Button>
  </div>
</Dialog>

<style>
  p {
    margin: 0;
  }
</style>
