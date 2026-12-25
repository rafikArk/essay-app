<script lang="ts">
  import type { Editor as TipTap, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import { cancelClose, closeNow, onEvent } from './lib/api';
  import Banner from './lib/components/Banner.svelte';
  import ConfirmDialog from './lib/components/ConfirmDialog.svelte';
  import EssayHeader from './lib/components/EssayHeader.svelte';
  import SheetList from './lib/components/SheetList.svelte';
  import Settings from './lib/components/Settings.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import StatusBar from './lib/components/StatusBar.svelte';
  import Toolbar from './lib/components/Toolbar.svelte';
  import UiIcon from './lib/components/icons/UiIcon.svelte';
  import { blockNativeMenu } from './lib/editor/contextMenu';
  import Editor from './lib/editor/Editor.svelte';
  import { essayLangKey } from './lib/editor/essayLang';
  import { language, t } from './lib/i18n';
  import { dialogOpen, isModCode, isModKey } from './lib/shortcuts';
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
    spellNotice,
    start,
  } from './lib/stores/sheet';
  import { countDoc } from './lib/stores/stats';
  import { paneKey, panes, togglePane, watchUi } from './lib/stores/ui';

  let editor = $state.raw<TipTap>();
  // Not null while the close dialog is open.
  let answer = $state.raw<((quit: boolean) => void) | null>(null);

  // The trashed essay that waits for the delete confirmation.
  let doomed = $state<number | null>(null);
  let settingsOpen = $state(false);

  const create = () => void newSheet(get(language));

  function changed(changedEditor: TipTap): void {
    editContent(() => {
      const { doc } = changedEditor.state;
      const counts = countDoc(doc, essayLangKey.getState(changedEditor.state)!);
      const plain = doc.textBetween(0, doc.content.size, '\n');
      return {
        docJson: JSON.stringify(changedEditor.getJSON()),
        wordCount: counts.words,
        charCount: counts.chars,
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
    if (answer || dialogOpen()) return;
    if (isModKey(event, 'n')) {
      event.preventDefault();
      if (!event.repeat) create();
    } else if (isModCode(event, 'Comma', ',')) {
      event.preventDefault();
      settingsOpen = true;
    } else {
      paneKey(event);
    }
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
    const offUi = watchUi();
    const offMenu = blockNativeMenu(window);
    void start();
    return () => {
      offMenu();
      offUi();
      offLibrary();
      offClose();
      offStorage();
    };
  });
</script>

<svelte:window onkeydown={keydown} />

<main>
  <Banner
    save={$saveState}
    failure={$failure}
    spell={$spellNotice}
    ondismiss={() => failure.set(null)}
    onspelldismiss={() => spellNotice.set(null)}
  />

  {#if $sheets}
    <div class="panes">
      <div class="pane library" data-pane="library" hidden={!$panes.library}>
        <Sidebar />
      </div>
      <div class="pane list" data-pane="sheetList" hidden={!$panes.sheetList}>
        <SheetList
          sheets={$sheets}
          openId={$current?.id}
          onopen={openSheet}
          onnew={create}
          ondeleteforever={(id) => (doomed = id)}
        />
      </div>

      <section class="essay" data-pane="editor" tabindex="-1" aria-label={$t('essay.label')}>
        <div class="bar">
          <button
            type="button"
            aria-pressed={$panes.library}
            aria-keyshortcuts="Control+1"
            aria-label={$t('pane.library')}
            title={$t('pane.library')}
            onclick={() => togglePane('library')}
          >
            <UiIcon name="library" />
          </button>
          <button
            type="button"
            aria-pressed={$panes.sheetList}
            aria-keyshortcuts="Control+2"
            aria-label={$t('pane.sheetList')}
            title={$t('pane.sheetList')}
            onclick={() => togglePane('sheetList')}
          >
            <UiIcon name="sheetList" />
          </button>
          <button
            type="button"
            class="end"
            aria-keyshortcuts="Control+,"
            aria-label={$t('settings.open')}
            title={$t('settings.open')}
            onclick={() => (settingsOpen = true)}
          >
            <UiIcon name="settings" />
          </button>
        </div>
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
            {#if editor}
              <StatusBar {editor} />
            {/if}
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

  {#if settingsOpen}
    <Settings onclose={() => (settingsOpen = false)} />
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
    /* A closed pane leaves its column with no width. */
    grid-template-columns: auto auto minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    min-block-size: 0;
  }

  /* The pane stretches its one child to the full height. */
  .pane {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    min-block-size: 0;
  }

  .pane[hidden] {
    display: none;
  }

  .library {
    grid-column: 1;
    inline-size: var(--pane-library-width);
  }

  .list {
    grid-column: 2;
    inline-size: var(--pane-sheet-list-width);
  }

  .essay {
    display: flex;
    grid-column: 3;
    flex-direction: column;
    min-block-size: 0;
  }

  .bar {
    display: flex;
    gap: var(--space-1);
    padding: var(--space-1) var(--space-2);
  }

  .bar button {
    display: inline-flex;
    padding: var(--space-1) var(--space-2);
    border: 1px solid transparent;
    border-radius: var(--radius-small);
    background: none;
    color: var(--color-text-muted);
  }

  .bar button:hover,
  .bar button:focus-visible {
    border-color: var(--color-border);
  }

  .bar button[aria-pressed='true'] {
    background: var(--color-selection);
    color: var(--color-text);
  }

  .bar .end {
    margin-inline-start: auto;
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
