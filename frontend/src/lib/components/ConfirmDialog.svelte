<!-- A modal question before an action. Escape and the first focus keep the state. An action that
     deletes nothing uses the `primary` variant. -->
<script lang="ts">
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';

  let {
    title,
    message,
    confirmLabel,
    cancelLabel,
    onconfirm,
    oncancel,
    variant = 'danger',
  }: {
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel: string;
    onconfirm: () => void;
    oncancel: () => void;
    variant?: 'danger' | 'primary';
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
    <Button {variant} onclick={onconfirm}>{confirmLabel}</Button>
  </div>
</Dialog>

<style>
  p {
    margin: 0;
  }
</style>
