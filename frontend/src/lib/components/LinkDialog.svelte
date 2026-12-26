<!-- Adds, changes, or removes a link (FR-024). -->
<script lang="ts">
  import { openLink } from '../editor/linkPolicy';
  import { t } from '../i18n';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';
  import UiIcon from './icons/UiIcon.svelte';
  import './field.css';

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

  const id = $props.id();
  let input: HTMLInputElement;
  // The dialog shows the link that was there when it opened.
  // svelte-ignore state_referenced_locally
  let address = $state(href);
  let refused = $state(false);

  function save(value: string): void {
    if (onsave(value)) return onclose();
    refused = true;
    input.focus();
  }
</script>

<Dialog width="form" aria-labelledby="{id}-title" oncancel={onclose}>
  <form
    onsubmit={(event) => {
      event.preventDefault();
      save(address);
    }}
  >
    <h2 id="{id}-title">{$t('link.title')}</h2>
    <label>
      {$t('link.address')}
      <input
        class="field"
        type="text"
        dir="ltr"
        spellcheck="false"
        autocomplete="off"
        aria-invalid={refused}
        aria-describedby={refused ? `${id}-refused` : undefined}
        data-autofocus
        bind:this={input}
        bind:value={address}
        oninput={() => (refused = false)}
      />
    </label>
    {#if refused}
      <p class="refused" id="{id}-refused" role="alert">
        <UiIcon name="error" />
        {$t('link.refused')}
      </p>
    {/if}
    <div class="actions">
      {#if href}
        <Button variant="danger-quiet" class="remove" onclick={() => save('')}>
          {$t('link.remove')}
        </Button>
        <!-- The keyboard path to open a link: Mod-K, then this button (FR-029). -->
        <Button
          class="open"
          onclick={() => {
            openLink(href);
            onclose();
          }}
        >
          {$t('link.open')}
        </Button>
      {/if}
      <Button class="cancel" onclick={onclose}>{$t('link.cancel')}</Button>
      <Button variant="primary" type="submit">{$t('link.save')}</Button>
    </div>
  </form>
</Dialog>

<style>
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .actions :global(.remove) {
    margin-inline-end: auto;
  }

  .refused {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    margin-block: var(--space-2) 0;
    color: var(--color-danger);
  }
</style>
