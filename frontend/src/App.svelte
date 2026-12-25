<script lang="ts">
  import type { Editor as TipTap, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import { cancelClose, closeNow, onEvent } from './lib/api';
  import Banner from './lib/components/Banner.svelte';
  import ConfirmDialog from './lib/components/ConfirmDialog.svelte';
  import EssayHeader from './lib/components/EssayHeader.svelte';
  import SheetList from './lib/components/SheetList.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import Toolbar from './lib/components/Toolbar.svelte';
  import Editor from './lib/editor/Editor.svelte';
  import { language, t } from './lib/i18n';
  import { dialogOpen, isModKey } from './lib/shortcuts';
  import { failure, filter, scope, sheets, watchLibrary } from './lib/stores/library';
  import { createCloseFlow } from './lib/stores/saver';
  import {
    current,
    editContent,
    editMeta,
    flush,
    locked,
    newSheet,
    openSheet,
    remove,
    restore,
    saveState,
    start,
  } from './lib/stores/sheet';

  let editor = $state.raw<TipTap>();
  // Not null while the close dialog is open.
  let answer = $state.raw<((quit: boolean) => void) | null>(null);

  // The trashed essay that waits for the delete confirmation.
  let doomed = $state<number | null>(null);

  const create = () => void newSheet(get(language));

  function changed(changedEditor: TipTap): void {
    editContent(() => {
      const { doc } = changedEditor.state;
      const plain = doc.textBetween(0, doc.content.size, '\n');
      return {
        docJson: JSON.stringify(changedEditor.getJSON()),
        // The counts come with the status bar (US5).
        wordCount: 0,
        charCount: 0,
        excerpt: Array.from(plain).slice(0, 120).join(''),
      };
    });
  }

  function reply(quit: boolean): void {
    answer?.(quit);
    answer = null;
  }

  function confirmDelete(): void {
    const id = doomed!;
    doomed = null;
    void remove([id]);
  }

  function keydown(event: KeyboardEvent): void {
    if (!isModKey(event, 'n') || answer || dialogOpen()) return;
    event.preventDefault();
    if (!event.repeat) create();
  }

  onMount(() => {
    // The listeners must exist before the first bound call.
    const offClose = onEvent(
      'app:flush-request',
      createCloseFlow({
        flush,
        closeNow,
        cancelClose,
        ask: () => new Promise<boolean>((resolve) => (answer = resolve)),
      }),
    );
    const offStorage = onEvent('storage:error', ({ code, detail }) =>
      failure.set({ code: code === 'storage_full' ? code : 'storage', detail }),
    );
    const offLibrary = watchLibrary();
    void start();
    return () => {
      offLibrary();
      offClose();
      offStorage();
    };
  });
</script>

<svelte:window onkeydown={keydown} />

<main>
  <Banner save={$saveState} failure={$failure} ondismiss={() => failure.set(null)} />

  {#if $sheets}
    <div class="panes">
      <Sidebar />
      <SheetList
        sheets={$sheets}
        openId={$current?.id}
        onopen={openSheet}
        onnew={create}
        ondeleteforever={(id) => (doomed = id)}
      />

      <section class="essay">
        {#if $current}
          {#if $current.trashed}
            <div class="notice" role="status">
              <p>{$t('trash.notice')}</p>
              <button type="button" onclick={() => restore($current.id)}>
                {$t('trash.restore')}
              </button>
              <button type="button" class="danger" onclick={() => (doomed = $current.id)}>
                {$t('trash.delete')}
              </button>
            </div>
          {/if}
          {#key $current.id}
            <EssayHeader
              title={$current.title}
              topic={$current.topic}
              lang={$current.lang}
              readOnly={$current.trashed || $locked}
              onchange={editMeta}
            />
            {#if editor && !$current.trashed}
              <Toolbar {editor} />
            {/if}
            <div class="scroll">
              <Editor
                content={JSON.parse($current.docJson) as JSONContent}
                lang={$current.lang}
                readOnly={$current.trashed || $locked}
                oneditor={(created) => (editor = created)}
                onupdate={changed}
              />
            </div>
          {/key}
        {:else if $sheets.length === 0 && $scope.kind === 'all' && !$filter}
          <div class="empty">
            <p>{$t('list.empty')}</p>
            <button type="button" onclick={create}>{$t('list.first')}</button>
          </div>
        {/if}
      </section>
    </div>
  {/if}

  {#if doomed !== null}
    <ConfirmDialog
      title={$t('trash.confirmTitle')}
      message={$t('trash.confirmMessage')}
      confirmLabel={$t('trash.delete')}
      cancelLabel={$t('dialog.cancel')}
      onconfirm={confirmDelete}
      oncancel={() => (doomed = null)}
    />
  {/if}

  {#if answer}
    <ConfirmDialog
      title={$t('close.title')}
      message={$t('close.message')}
      confirmLabel={$t('close.quit')}
      cancelLabel={$t('close.stay')}
      onconfirm={() => reply(true)}
      oncancel={() => reply(false)}
    />
  {/if}
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    block-size: 100%;
  }

  .panes {
    display: grid;
    flex: 1;
    grid-template-columns:
      var(--pane-library-width) var(--pane-sheet-list-width)
      minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    min-block-size: 0;
  }

  .essay {
    display: flex;
    flex-direction: column;
    min-block-size: 0;
  }

  .scroll {
    flex: 1;
    overflow-y: auto;
    min-block-size: 0;
  }

  .notice {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    padding-inline: var(--space-4);
    border-block-end: 1px solid var(--color-border);
    background: var(--color-raised);
  }

  .danger {
    color: var(--color-danger);
  }

  .empty {
    margin: auto;
    text-align: center;
  }
</style>
