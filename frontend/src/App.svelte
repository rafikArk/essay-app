<script lang="ts">
  import type { Editor as TipTap, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
  import { get } from 'svelte/store';
  import { cancelClose, closeNow, onEvent } from './lib/api';
  import Banner from './lib/components/Banner.svelte';
  import ConfirmDialog from './lib/components/ConfirmDialog.svelte';
  import EssayHeader from './lib/components/EssayHeader.svelte';
  import SheetList from './lib/components/SheetList.svelte';
  import Toolbar from './lib/components/Toolbar.svelte';
  import Editor from './lib/editor/Editor.svelte';
  import { language, t } from './lib/i18n';
  import { createCloseFlow } from './lib/stores/saver';
  import {
    current,
    editContent,
    editMeta,
    failure,
    flush,
    newSheet,
    openSheet,
    saveState,
    sheets,
    start,
  } from './lib/stores/sheet';

  let editor = $state.raw<TipTap>();
  // Not null while the close dialog is open.
  let answer = $state.raw<((quit: boolean) => void) | null>(null);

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

  function keydown(event: KeyboardEvent): void {
    if (!event.ctrlKey || event.shiftKey || event.altKey || event.metaKey || answer) return;
    // With an Arabic keyboard layout, the key is not a Latin letter.
    const latin = /^[a-z]$/i.test(event.key);
    if (latin ? event.key.toLowerCase() !== 'n' : event.code !== 'KeyN') return;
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
    void start();
    return () => {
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
      <SheetList sheets={$sheets} openId={$current?.id} onopen={openSheet} onnew={create} />

      <section class="essay">
        {#if $current}
          {#key $current.id}
            <EssayHeader
              title={$current.title}
              topic={$current.topic}
              lang={$current.lang}
              onchange={editMeta}
            />
            {#if editor}
              <Toolbar {editor} />
            {/if}
            <div class="scroll">
              <Editor
                content={JSON.parse($current.docJson) as JSONContent}
                lang={$current.lang}
                oneditor={(created) => (editor = created)}
                onupdate={changed}
              />
            </div>
          {/key}
        {:else if $sheets.length === 0}
          <div class="empty">
            <p>{$t('list.empty')}</p>
            <button type="button" onclick={create}>{$t('list.first')}</button>
          </div>
        {/if}
      </section>
    </div>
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
    grid-template-columns: var(--pane-sheet-list-width) minmax(0, 1fr);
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

  .empty {
    margin: auto;
    text-align: center;
  }
</style>
