<!-- Adds, changes, or removes a link (FR-024). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../i18n';

  let {
    href,
    onsave,
    onclose,
  }: {
    /** The target of the link at the selection, or an empty text. */
    href: string;
    /** False when the app refuses the address. An empty address removes the link. */
    onsave: (address: string) => boolean;
    onclose: () => void;
  } = $props();

  let dialog: HTMLDialogElement;
  let input: HTMLInputElement;
  // The dialog shows the link that was there when it opened.
  // svelte-ignore state_referenced_locally
  let address = $state(href);
  let refused = $state(false);

  onMount(() => {
    // jsdom has no showModal.
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute('open', '');
    input.select();
    input.focus();
  });

  function save(value: string): void {
    if (onsave(value)) onclose();
    else refused = true;
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="link-title"
  oncancel={(event) => {
    event.preventDefault();
    onclose();
  }}
>
  <form
    onsubmit={(event) => {
      event.preventDefault();
      save(address);
    }}
  >
    <h2 id="link-title">{$t('link.title')}</h2>
    <label>
      {$t('link.address')}
      <input
        type="text"
        dir="ltr"
        spellcheck="false"
        autocomplete="off"
        aria-invalid={refused}
        bind:this={input}
        bind:value={address}
        oninput={() => (refused = false)}
      />
    </label>
    {#if refused}
      <p class="refused" role="alert">{$t('link.refused')}</p>
    {/if}
    <div class="actions">
      {#if href}
        <button type="button" class="remove" onclick={() => save('')}>{$t('link.remove')}</button>
      {/if}
      <button type="button" class="cancel" onclick={onclose}>{$t('link.cancel')}</button>
      <button type="submit">{$t('link.save')}</button>
    </div>
  </form>
</dialog>

<style>
  dialog {
    inline-size: 28rem;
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

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .actions {
    display: flex;
    gap: var(--space-2);
    justify-content: flex-end;
    margin-block-start: var(--space-4);
  }

  .remove {
    margin-inline-end: auto;
    color: var(--color-danger);
  }

  .refused {
    color: var(--color-danger);
  }
</style>
