<script lang="ts">
  import type { Editor as TipTap, JSONContent } from '@tiptap/core';
  import { undo } from '@tiptap/pm/history';
  import { onMount, tick } from 'svelte';
  import { get } from 'svelte/store';
  import { cancelClose, closeNow, onEvent } from './lib/api';
  import ItemMenu from './lib/components/method/ItemMenu.svelte';
  import MethodPane from './lib/components/method/MethodPane.svelte';
  import Banner from './lib/components/Banner.svelte';
  import Button from './lib/components/Button.svelte';
  import ConfirmDialog from './lib/components/ConfirmDialog.svelte';
  import EmptyState from './lib/components/EmptyState.svelte';
  import EssayHeader from './lib/components/EssayHeader.svelte';
  import SheetList from './lib/components/SheetList.svelte';
  import ShortcutList from './lib/components/ShortcutList.svelte';
  import Settings from './lib/components/Settings.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import StatusBar from './lib/components/StatusBar.svelte';
  import Toast from './lib/components/Toast.svelte';
  import TopBar from './lib/components/TopBar.svelte';
  import UiIcon from './lib/components/icons/UiIcon.svelte';
  import { blockNativeMenu } from './lib/editor/contextMenu';
  import Editor from './lib/editor/Editor.svelte';
  import { essayLangKey } from './lib/editor/essayLang';
  import { guardDrops } from './lib/dropGuard';
  import { language, t } from './lib/i18n';
  import { turnOff, turnOn } from './lib/guide/transitions';
  import {
    changeGuide,
    dismissOffer,
    earlierDraft,
    essayHeld,
    guideOffered,
    guideReadOnly,
    offerGuide,
    guide,
    resumeTrial,
  } from './lib/stores/guide';
  import { watchGuideProgress } from './lib/stores/guideProgress';
  import OfferBanner from './lib/components/guide/OfferBanner.svelte';
  import EarlierDraftView from './lib/components/guide/EarlierDraftView.svelte';
  import RebuildOutlineView from './lib/components/guide/RebuildOutlineView.svelte';
  import { dialogOpen, isModAltKey, isModCode, isModKey, stopsSelectAll } from './lib/shortcuts';
  import { failure, libraryEmpty, sheets, watchLibrary } from './lib/stores/library';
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
  import { BLOCK_MENU } from './lib/editor/extensions/drag-handle';
  import { NOTE_OPEN } from './lib/editor/extensions/note-marker';
  import { isLinkedType } from './lib/editor/extensions/outline-link';
  import { addSentenceNote } from './lib/method/addNote';
  import { saveForLater } from './lib/method/commands';
  import { openReorder, openRewrite } from './lib/method/modes';
  import { itemOfBlock } from './lib/method/query';
  import { countDoc } from './lib/text/counts';
  import { isolate } from './lib/text/isolate';
  import {
    choiceNotice,
    editorMode,
    essayHidden,
    methodPane,
    targetPopover,
    narrow,
    noteFocus,
    openMethodPane,
    openOutline,
    paneKey,
    panes,
    restoreFocus,
    toggleGuideTab,
    toggleMethodPane,
    watchUi,
  } from './lib/stores/ui';

  let editor = $state.raw<TipTap>();
  // Not null while the close dialog is open.
  let answer = $state.raw<((quit: boolean) => void) | null>(null);

  // The trashed essay that waits for the delete confirmation.
  let doomed = $state<number | null>(null);
  const doomedTitle = $derived(
    $current?.id === doomed ? $current?.title : $sheets?.find((s) => s.id === doomed)?.title,
  );
  let settingsOpen = $state(false);
  let shortcutsOpen = $state(false);
  // The block whose item menu is open.
  let linking = $state.raw<{ editor: TipTap; blockId: string } | null>(null);
  // The method pane needs the editor of the open essay.
  const method = $derived($methodPane.open && !!$current && !!editor && !editor.isDestroyed);
  // In a narrow window, it takes the place of the sheet list (plan D5).
  const covered = $derived(method && $narrow);

  // True when the essay text scrolls under the top bar. A new essay starts at the top.
  let scrolled = $state(false);
  $effect(() => {
    void $current?.id;
    scrolled = false;
    $targetPopover = false;
  });

  // A new essay starts at its title, so the keyboard goes on from there (FR-029).
  async function create(): Promise<void> {
    const before = get(current)?.id;
    await newSheet(get(language));
    // A failed create keeps the old essay, with no offer.
    const made = get(current)?.id;
    if (made !== undefined && made !== before) offerGuide(made);
    await tick();
    document.querySelector<HTMLElement>('textarea.title')?.focus();
  }
  // The message of the editor pane with no essay (005 P09, P10).
  const empty = $derived($libraryEmpty ? 'library' : 'noEssay');

  function changed(changedEditor: TipTap): void {
    // Undo in the toast must reverse the choice, not a later change.
    choiceNotice.set(null);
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

  async function acceptOffer(): Promise<void> {
    await changeGuide(turnOn);
    openMethodPane('guide');
  }

  function reply(quit: boolean): void {
    answer?.(quit);
    answer = null;
  }

  // The action removes its own button, so the focus goes to the essay (FR-029).
  async function thenEditor(action: () => unknown): Promise<void> {
    await action();
    await tick();
    restoreFocus('editor');
  }

  async function confirmDelete(): Promise<void> {
    const id = doomed!;
    doomed = null;
    await remove([id]);
    await tick();
    restoreFocus('sheetList');
  }

  // A stored trial of the finished test shows again after a load (006 FR-032).
  $effect(() => {
    if ($guide && editor && !editor.isDestroyed) resumeTrial(editor);
  });

  // The guide counts the text of the editor that shows now.
  $effect(() => {
    if (editor && !editor.isDestroyed) return watchGuideProgress(editor);
  });

  const cursorBlock = (at: TipTap) => at.state.doc.maybeChild(at.state.selection.$from.index(0));

  /** Opens the item menu of a block that can have a link. */
  function openItemMenu(blockId?: string): void {
    if (!editor || editor.isDestroyed || !editor.isEditable || $editorMode !== 'write') return;
    if ($essayHidden) return;
    let block = blockId ? undefined : cursorBlock(editor);
    editor.state.doc.forEach((node) => {
      if (node.attrs.id === blockId) block = node;
    });
    if (block && isLinkedType(block.type.name)) linking = { editor, blockId: block.attrs.id };
  }

  /** Opens the outline at the item of the block at the cursor (FR-012). */
  function goToItem(): void {
    if (!editor || editor.isDestroyed || $editorMode !== 'write' || $essayHidden) return;
    const block = cursorBlock(editor);
    const item = block && itemOfBlock(editor.state.doc, block.attrs.id);
    if (item) openOutline(item.id);
  }

  /** True in the essay text. The footnote field is not a part of it. */
  const inEssayText = (target: EventTarget | null): boolean =>
    !$essayHidden &&
    // The read-only copy of an earlier draft is not the essay.
    $editorMode === 'write' &&
    target instanceof Element &&
    target.closest('.essay-editor > .ProseMirror') !== null &&
    target.closest('.footnote-popover') === null;

  function keydown(event: KeyboardEvent): void {
    if (stopsSelectAll(event)) event.preventDefault();
    if (answer || dialogOpen()) return;
    if (isModKey(event, 'n')) {
      event.preventDefault();
      if (!event.repeat) void create();
    } else if (isModCode(event, 'Comma', ',')) {
      event.preventDefault();
      settingsOpen = true;
    } else if (isModCode(event, 'Slash', '/')) {
      event.preventDefault();
      shortcutsOpen = true;
    } else if (isModAltKey(event, 'g')) {
      event.preventDefault();
      if ($current) $targetPopover = true;
    } else if (isModCode(event, 'Digit3', '3')) {
      event.preventDefault();
      if ($current) toggleMethodPane();
    } else if (isModCode(event, 'Digit4', '4')) {
      event.preventDefault();
      if ($current) toggleGuideTab();
    } else if (isModKey(event, 'g', true)) {
      event.preventDefault();
      if (!event.repeat) void changeGuide((state) => (state.enabled ? turnOff : turnOn)(state));
    } else if (isModCode(event, 'Enter', 'Enter')) {
      if (!inEssayText(event.target) || event.isComposing) return;
      event.preventDefault();
      if (editor) openRewrite(editor);
    } else if (isModAltKey(event, 'n')) {
      if (!inEssayText(event.target) || event.isComposing) return;
      event.preventDefault();
      if (editor && !editor.isDestroyed) void addSentenceNote(editor);
    } else if (isModAltKey(event, 's')) {
      if (!inEssayText(event.target) || event.isComposing) return;
      event.preventDefault();
      if (editor && !editor.isDestroyed) {
        const tr = saveForLater(editor.state);
        if (tr) editor.view.dispatch(tr);
      }
    } else if (isModAltKey(event, 'r')) {
      event.preventDefault();
      if ($current && editor) openReorder(editor);
    } else if (isModAltKey(event, 'k')) {
      event.preventDefault();
      if ($current) openItemMenu();
    } else if (isModAltKey(event, 'j')) {
      event.preventDefault();
      if ($current) goToItem();
    } else if (isModKey(event, 'o', true)) {
      event.preventDefault();
      if ($current) openOutline();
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
    const offLibrary = watchLibrary();
    const offUi = watchUi();
    const offMenu = blockNativeMenu(window);
    const offDrop = guardDrops(window);
    const blockMenu = (event: Event) => openItemMenu((event as CustomEvent<string>).detail);
    window.addEventListener(BLOCK_MENU, blockMenu);
    const openNotes = (event: Event) => {
      openMethodPane('notes');
      noteFocus.set({ sentence: (event as CustomEvent<string>).detail });
    };
    window.addEventListener(NOTE_OPEN, openNotes);
    void start();
    return () => {
      window.removeEventListener(BLOCK_MENU, blockMenu);
      window.removeEventListener(NOTE_OPEN, openNotes);
      offMenu();
      offUi();
      offLibrary();
      offClose();
      offDrop();
    };
  });
</script>

<svelte:window onkeydown={keydown} />

<main>
  {#snippet messages()}
    {#if $saveState.status === 'error' && $saveState.error}
      <Banner kind="danger">
        {$t('banner.saveFailed')}
        {$t(`error.${$saveState.error.code}`, { detail: $saveState.error.detail })}
      </Banner>
    {/if}
    {#if $failure}
      <Banner kind="danger" onclose={() => thenEditor(() => failure.set(null))}>
        {$t(`error.${$failure.code}`, { detail: $failure.detail })}
      </Banner>
    {/if}
    {#if $spellNotice}
      <Banner kind="info" onclose={() => thenEditor(() => spellNotice.set(null))}>
        {$t(`spell.missing.${$spellNotice.lang}`, { dictionary: $spellNotice.dictionary })}
      </Banner>
    {/if}
  {/snippet}

  {#if $sheets}
    <div class="panes">
      <div class="pane library" data-pane="library" hidden={!$panes.library}>
        <Sidebar />
      </div>
      <div class="pane list" data-pane="sheetList" hidden={!$panes.sheetList || covered}>
        <SheetList
          sheets={$sheets}
          openId={$current?.id}
          onopen={openSheet}
          onnew={create}
          ondeleteforever={(id) => (doomed = id)}
        />
      </div>

      <section class="essay" data-pane="editor" tabindex="-1" aria-label={$t('essay.label')}>
        <TopBar
          editor={$current && !$current.trashed && $editorMode === 'write' && !$essayHidden
            ? editor
            : undefined}
          {scrolled}
          method={!!$current}
          onrewrite={$current && $editorMode === 'write' && !$essayHidden
            ? () => editor && openRewrite(editor)
            : undefined}
          onreorder={$current && $editorMode === 'write' && !$essayHidden
            ? () => editor && openReorder(editor)
            : undefined}
          onsettings={() => (settingsOpen = true)}
          onshortcuts={() => (shortcutsOpen = true)}
        />
        {@render messages()}
        {#if $guideOffered}
          <OfferBanner
            onturnon={() => thenEditor(acceptOffer)}
            onclose={() => thenEditor(dismissOffer)}
          />
        {/if}
        {#if $current}
          {#if $current.trashed}
            <Banner kind="info">
              {$t('trash.notice')}
              {#snippet actions()}
                <Button variant="primary" onclick={() => thenEditor(() => restore($current.id))}>
                  <UiIcon name="restore" />
                  {$t('trash.restore')}
                </Button>
                <Button variant="danger-quiet" onclick={() => (doomed = $current.id)}>
                  {$t('trash.delete')}
                </Button>
              {/snippet}
            </Banner>
          {/if}
          {#key $current.id}
            <!-- In Write, the scrollbar is at the end side of the essay. There it does not cover
                 the handle and the link bars. Rewrite and Reorder keep the interface direction. -->
            <!-- Until the guide loads, the essay does not show: a rebuild can hide its text
                 (006 FR-029). It keeps the focus, so it is not `hidden`. -->
            <div
              class={['scroll', { held: $essayHeld }]}
              hidden={$essayHidden || $editorMode === 'draft'}
              dir={$editorMode !== 'write' ? undefined : $current.lang === 'ar' ? 'rtl' : 'ltr'}
              onscroll={(event) => (scrolled = event.currentTarget.scrollTop > 0)}
            >
              <!-- Rewrite and Reorder show the topic. The header stays for the window title.
                   It keeps the interface direction. -->
              <div hidden={$editorMode !== 'write'} dir={$language === 'ar' ? 'rtl' : 'ltr'}>
                <EssayHeader
                  title={$current.title}
                  topic={$current.topic}
                  lang={$current.lang}
                  readOnly={$current.trashed || $locked}
                  onchange={editMeta}
                  onenter={() => editor?.commands.focus('start')}
                />
              </div>
              <Editor
                content={JSON.parse($current.docJson) as JSONContent}
                essayId={$current.id}
                lang={$current.lang}
                topic={$current.topic}
                readOnly={$current.trashed || $locked}
                oneditor={(created) => (editor = created)}
                onupdate={changed}
              />
            </div>
            {#if $editorMode === 'draft' && $earlierDraft?.sheetId === $current.id}
              {#key $earlierDraft}
                <EarlierDraftView
                  draft={$earlierDraft}
                  onclose={() => thenEditor(() => editorMode.set('write'))}
                />
              {/key}
            {/if}
            {#if $essayHidden && editor && !editor.isDestroyed}
              {#key editor}
                <RebuildOutlineView
                  {editor}
                  topic={$current.topic}
                  lang={$current.lang}
                  readOnly={$guideReadOnly}
                />
              {/key}
            {/if}
            {#if editor}
              <StatusBar
                {editor}
                save={$saveState}
                readOnly={$current.trashed || $locked}
                onchange={editMeta}
                bind:targetOpen={$targetPopover}
              />
            {/if}
          {/key}
        {:else}
          <EmptyState
            title={$t(`empty.${empty}.title`)}
            reason={$t(`empty.${empty}.reason`)}
            action={{
              label: $libraryEmpty ? $t('empty.library.action') : $t('list.new'),
              shortcut: 'app.newEssay',
              onclick: create,
            }}
          />
        {/if}
      </section>

      {#if linking && linking.editor === editor && !linking.editor.isDestroyed && !$essayHidden}
        {#key linking}
          <ItemMenu
            editor={linking.editor}
            blockId={linking.blockId}
            onclose={() => (linking = null)}
          />
        {/key}
      {/if}

      {#if method && editor && $current}
        <div class={['pane', 'method', { covering: covered }]} data-pane="method">
          {#key editor}
            <MethodPane {editor} topic={$current.topic} lang={$current.lang} />
          {/key}
        </div>
      {/if}
    </div>
  {:else}
    <!-- The library did not load. -->
    {@render messages()}
  {/if}

  <Toast />
  <Toast
    store={choiceNotice}
    message="rewrite.chosen"
    notes={$choiceNotice?.notes.map((note) => `rewrite.${note}` as const)}
    onundo={() => editor && undo(editor.state, editor.view.dispatch)}
  />

  {#if settingsOpen}
    <Settings onclose={() => (settingsOpen = false)} />
  {/if}

  {#if shortcutsOpen}
    <ShortcutList onclose={() => (shortcutsOpen = false)} />
  {/if}

  {#if doomed !== null}
    <ConfirmDialog
      title={$t('trash.confirmTitle', { name: isolate(doomedTitle || $t('list.untitled')) })}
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
    grid-template-columns: auto auto minmax(0, 1fr) auto;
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
    grid-row: 1;
    inline-size: var(--pane-library-width);
  }

  .list {
    grid-column: 2;
    grid-row: 1;
    inline-size: var(--pane-sheet-list-width);
  }

  .essay {
    display: flex;
    grid-column: 3;
    grid-row: 1;
    flex-direction: column;
    min-block-size: 0;
  }

  .method {
    grid-column: 4;
    grid-row: 1;
    inline-size: var(--pane-method-width);
    border-inline-start: 1px solid var(--color-separator);
  }

  .method.covering {
    grid-column: 2;
    inline-size: var(--pane-sheet-list-width);
    border-inline: 0 solid var(--color-separator);
    border-inline-end-width: 1px;
  }

  /* `position` keeps the block drag handle inside this area, so it scrolls with its block. */
  .scroll {
    position: relative;
    flex: 1;
    overflow-y: auto;
    min-block-size: 0;
  }

  .scroll.held {
    opacity: 0;
  }
</style>
