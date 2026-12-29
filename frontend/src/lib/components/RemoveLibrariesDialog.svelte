<!-- Takes libraries out of the recent list. It changes no file (009 contracts/switcher-ui.md). -->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { listLibraries, removeLibrary, type LibraryItem, type LibraryList } from '../api/libraries';
  import { t } from '../i18n';
  import { report } from '../stores/library';
  import Button from './Button.svelte';
  import Dialog from './Dialog.svelte';

  let {
    onclose,
    sample,
  }: {
    onclose: () => void;
    /** A list for the gallery, in place of the recent list. */
    sample?: LibraryList;
  } = $props();

  const id = $props.id();
  let entries = $state.raw<LibraryItem[]>([]);
  let actions: HTMLElement;

  // The default library and the open library cannot go.
  const show = (list: LibraryList) =>
    (entries = list.recent.filter((item) => !item.isDefault && item.state !== 'open'));

  async function remove(folder: string): Promise<void> {
    try {
      show(await removeLibrary(folder));
      await tick();
      // The row with the focus is gone.
      actions.querySelector('button')?.focus();
    } catch (error) {
      report(error);
    }
  }

  onMount(() => {
    if (sample) show(sample);
    else listLibraries().then(show).catch(report);
  });
</script>

<Dialog width="form" aria-labelledby="{id}-title" aria-describedby="{id}-text" oncancel={onclose}>
  <h2 id="{id}-title">{$t('libraries.removeTitle')}</h2>
  <p id="{id}-text">{$t('libraries.removeText')}</p>
  <ul>
    {#each entries as item (item.folder)}
      <li>
        <div class="lines">
          <bdi class="name">{item.name}</bdi>
          <bdi class="folder" dir="ltr">{item.folder}</bdi>
        </div>
        <Button
          variant="danger-quiet"
          aria-label="{$t('libraries.removeOne')} {item.name}"
          onclick={() => remove(item.folder)}
        >
          {$t('libraries.removeOne')}
        </Button>
      </li>
    {/each}
  </ul>
  <div class="actions" bind:this={actions}>
    <Button data-autofocus onclick={onclose}>{$t('dialog.close')}</Button>
  </div>
</Dialog>

<style>
  p {
    margin: 0;
  }

  ul {
    margin-block: var(--space-3) 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    justify-content: space-between;
    padding-block: var(--space-2);
    border-block-start: 1px solid var(--color-separator);
  }

  .lines {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-inline-size: 0;
  }

  .folder {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
  }
</style>
