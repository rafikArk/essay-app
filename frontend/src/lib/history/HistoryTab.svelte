<!--
  The saved versions of the essay, as a tab of the method pane
  (specs/003-history-search/contracts/screens.md "History tab").
-->
<script lang="ts">
  import { tick } from 'svelte';
  import Banner from '../components/Banner.svelte';
  import Button from '../components/Button.svelte';
  import ConfirmDialog from '../components/ConfirmDialog.svelte';
  import Dialog from '../components/Dialog.svelte';
  import EmptyState from '../components/EmptyState.svelte';
  import '../components/field.css';
  import UiIcon from '../components/icons/UiIcon.svelte';
  import { formatDate, t } from '../i18n';
  import {
    deleteVersion,
    historyBusy,
    renameVersion,
    saveFailed,
    versions,
    type VersionSummary,
  } from '../stores/history';
  import { current } from '../stores/sheet';
  import type { EssayLang } from '../text/bidi';
  import { isolate } from '../text/isolate';
  import SaveVersionPopover from './SaveVersionPopover.svelte';
  import VersionRow from './VersionRow.svelte';

  interface Props {
    lang: EssayLang;
    /** Shows the version in the editor pane. With no value, no row has a preview. */
    onpreview?: (version: VersionSummary) => void;
  }

  let { lang, onpreview }: Props = $props();

  const id = $props.id();
  const readOnly = $derived(!$current || $current.trashed);
  let root: HTMLElement;
  /** The button that the save popover opens at. */
  let opener = $state.raw<HTMLElement | null>(null);
  let renamed = $state.raw<VersionSummary | null>(null);
  let newName = $state('');
  let doomed = $state.raw<VersionSummary | null>(null);

  const rows = () => [...root.querySelectorAll<HTMLElement>('.row-main')];

  function open(event: MouseEvent): void {
    opener = event.currentTarget as HTMLElement;
  }

  function move(event: KeyboardEvent): void {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    const at = rows().indexOf(event.target as HTMLElement);
    if (!step || at < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    rows()[at + step]?.focus();
  }

  function askName(version: VersionSummary): void {
    newName = version.name ?? '';
    renamed = version;
  }

  function rename(event: SubmitEvent): void {
    event.preventDefault();
    const { id: versionId } = renamed!;
    renamed = null;
    void renameVersion(versionId, newName);
  }

  async function remove(version: VersionSummary): Promise<void> {
    doomed = null;
    const at = $versions?.findIndex((v) => v.id === version.id) ?? 0;
    await deleteVersion(version.id);
    await tick();
    const next = rows()[Math.min(at, rows().length - 1)];
    (next ?? root.querySelector<HTMLElement>('button'))?.focus();
  }

  function deleteMessage(version: VersionSummary): string {
    if (version.name) return $t('history.deleteMessage', { name: isolate(version.name) });
    const date = formatDate(version.createdAt, { dateStyle: 'medium', timeStyle: 'short' });
    return $t('history.deleteMessageUnnamed', { date: isolate(date) });
  }
</script>

<div class="history-tab list-pane" bind:this={root}>
  {#if $saveFailed}
    <div class="failed">
      <Banner kind="danger">{$t('history.saveFailed')}</Banner>
    </div>
  {/if}
  {#if $versions && !$versions.length}
    <div class="tour-target" data-tour="save-version">
      <EmptyState
        icon="history"
        title={$t('empty.history.title')}
        reason={$t('empty.history.reason')}
        action={readOnly
          ? undefined
          : {
              label: $t('history.save'),
              shortcut: 'history.save',
              onclick: () => (opener = root.querySelector<HTMLElement>('.empty button')),
            }}
      />
    </div>
  {:else if $versions}
    <div class="save">
      <Button
        disabled={readOnly}
        aria-busy={$historyBusy || undefined}
        aria-disabled={$historyBusy || undefined}
        onclick={open}
      >
        <UiIcon name="history" />
        {$t('history.save')}
      </Button>
    </div>
    <!-- The keys come from the rows inside. -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <ul onkeydown={move}>
      {#each $versions as version (version.id)}
        <li>
          <VersionRow
            {version}
            {lang}
            {readOnly}
            {onpreview}
            onrename={askName}
            ondelete={(v) => (doomed = v)}
          />
        </li>
      {/each}
    </ul>
  {/if}
</div>

{#if opener}
  <SaveVersionPopover {opener} onclose={() => (opener = null)} />
{/if}

{#if renamed}
  <Dialog width="confirm" aria-labelledby="{id}-title" oncancel={() => (renamed = null)}>
    <h2 id="{id}-title">{$t('history.renameTitle')}</h2>
    <form onsubmit={rename}>
      <label>
        {$t('history.nameLabel')}
        <input
          class="field"
          type="text"
          maxlength="200"
          autocomplete="off"
          dir="auto"
          data-autofocus
          bind:value={newName}
        />
      </label>
      <div class="actions">
        <Button onclick={() => (renamed = null)}>{$t('dialog.cancel')}</Button>
        <Button variant="primary" type="submit">{$t('history.rename')}</Button>
      </div>
    </form>
  </Dialog>
{/if}

{#if doomed}
  <ConfirmDialog
    title={$t('history.deleteTitle')}
    message={deleteMessage(doomed)}
    confirmLabel={$t('history.deleteConfirm')}
    cancelLabel={$t('dialog.cancel')}
    oncancel={() => (doomed = null)}
    onconfirm={() => remove(doomed!)}
  />
{/if}

<style>
  /* The box that the app tour points at. */
  .tour-target {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
  }

  .history-tab {
    display: flex;
    flex: 1;
    flex-direction: column;
    overflow-y: auto;
    min-block-size: 0;
    padding-block-end: var(--space-2);
    padding-inline: var(--space-2);
  }

  /* The pane is narrower than the text column of a banner. */
  .failed :global(.column) {
    padding-block: 0 var(--space-2);
    padding-inline: 0;
  }

  .save {
    display: flex;
    justify-content: flex-start;
    margin-block-end: var(--space-1);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
</style>
