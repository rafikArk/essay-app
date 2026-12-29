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
  import ExportDialog from './lib/components/ExportDialog.svelte';
  import ImportReport from './lib/components/ImportReport.svelte';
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
  import FindBar from './lib/find/FindBar.svelte';
  import PreviewBanner from './lib/history/PreviewBanner.svelte';
  import SaveVersionPopover from './lib/history/SaveVersionPopover.svelte';
  import { getStartNotice, type StartNotice } from './lib/api/libraries';
  import { findShortcut } from './lib/find/keys';
  import { guardDrops } from './lib/dropGuard';
  import { guardArabicMarks } from './lib/text/arabicMarks';
  import { guardFieldUndo } from './lib/text/fieldUndo';
  import { formatDate, formatNumber, language, t, type MessageKey } from './lib/i18n';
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
    resumeView,
  } from './lib/stores/guide';
  import { watchGuideProgress } from './lib/stores/guideProgress';
  import OfferBanner from './lib/components/guide/OfferBanner.svelte';
  import EarlierDraftView from './lib/components/guide/EarlierDraftView.svelte';
  import RebuildOutlineView from './lib/components/guide/RebuildOutlineView.svelte';
  import { closeImportReport, importReport, startImport } from './lib/stores/import';
  import { dialogOpen, isModAltKey, isModCode, isModKey, stopsSelectAll } from './lib/shortcuts';
  import { failure, libraryEmpty, report, sheets, watchLibrary } from './lib/stores/library';
  import { settings, updateSettings } from './lib/stores/settings';
  import {
    closePreview,
    historyNotice,
    preview,
    restoredNotice,
    restoreVersion,
    type EssayVersion,
  } from './lib/stores/history';
  import { createCloseFlow } from './lib/stores/saver';
  import { openSearch } from './lib/stores/search';
  import {
    current,
    editContent,
    editMeta,
    flush,
    locked,
    newSheet,
    openSheet,
    remove,
    reopens,
    restore,
    saveState,
    spellNotice,
    start,
  } from './lib/stores/sheet';
  import { autoStart, shouldOffer, start as startTour, tour } from './lib/tour/tour';
  import TourLayer from './lib/tour/TourLayer.svelte';
  import { BLOCK_MENU } from './lib/editor/extensions/drag-handle';
  import { NOTE_OPEN } from './lib/editor/extensions/note-marker';
  import { isLinkedType } from './lib/editor/extensions/outline-link';
  import { addSentenceNote } from './lib/method/addNote';
  import { saveForLater } from './lib/method/commands';
  import { openReorder, openRewrite } from './lib/method/modes';
  import { itemOfBlock } from './lib/method/query';
  import { countDoc } from './lib/text/counts';
  import { isolate, isolateLtr } from './lib/text/isolate';
  import {
    appDialog,
    choiceNotice,
    editorMode,
    essayHidden,
    methodPane,
    openingNotice,
    switcherOpen,
    targetPopover,
    narrow,
    noteFocus,
    openFind,
    closeMethodPane,
    openMethodPane,
    openOutline,
    paneKey,
    panes,
    replaceNotice,
    restoreFocus,
    showPane,
    toggleGuideTab,
    toggleMethodPane,
    exportTarget,
    showExported,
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
  // The first-start offer of the tour (007 FR-010).
  let tourOffer = $state(false);
  // Why the app did not open the last library (009 contracts/switcher-ui.md "Start notice").
  let startNotice = $state.raw<StartNotice | null>(null);

  async function readNotice(): Promise<void> {
    try {
      const found = await getStartNotice();
      if (found.kind) startNotice = found;
    } catch (error) {
      report(error);
    }
  }
  $effect(() => {
    if ($tour.phase !== 'idle') tourOffer = false;
  });

  /** After the settings and the last essay are there: the offer, or the tour of the demo. */
  async function welcome(): Promise<void> {
    // The first start of a new library shows the outline of the guide essay.
    if ($settings?.newLibrary && $current) openMethodPane('outline');
    if (shouldOffer()) {
      tourOffer = true;
      // The app offers the tour one time, so the offer counts when it shows.
      await updateSettings({ tourOffered: true }).catch(report);
    }
    await autoStart();
  }

  // The exit of the tour puts the focus on the tour button, because the banner is gone then.
  function takeOffer(): void {
    document.querySelector<HTMLElement>('[data-tour="tour-button"]')?.focus();
    void startTour();
  }

  // The save version popover. `from` had the focus before it opened.
  let saving = $state.raw<{ from: HTMLElement | null } | null>(null);
  // The popover opens next to this box, under the top bar.
  let saveAnchor = $state.raw<HTMLElement>();
  // The block whose item menu is open.
  let linking = $state.raw<{ editor: TipTap; blockId: string } | null>(null);
  // The version that shows in place of the essay, and its view-only editor. The essay editor
  // stays, so its undo history stays.
  const shown = $derived($preview && $preview.sheetId === $current?.id ? $preview : null);
  let previewEditor = $state.raw<TipTap>();
  // The version that waits for the restore confirmation.
  let restoring = $state.raw<EssayVersion | null>(null);
  const restoreMessage = $derived.by(() => {
    if (!restoring) return '';
    // formatDate reads the interface language, so a change of it must make the date again.
    void $language;
    const { name, createdAt } = restoring;
    const date = isolate(formatDate(createdAt, { dateStyle: 'medium', timeStyle: 'short' }));
    return name
      ? $t('history.restore.message', { name: isolate(name), date })
      : $t('history.restore.messageUnnamed', { date });
  });
  /** The editor that the writer sees. */
  const active = $derived(shown ? previewEditor : editor);
  // The method pane needs that editor.
  const method = $derived($methodPane.open && !!$current && !!active && !active.isDestroyed);
  // In a narrow window, it takes the place of the sheet list (plan D5).
  const covered = $derived(method && $narrow);

  // True when the essay text scrolls under the top bar. A new essay starts at the top.
  let scrolled = $state(false);
  $effect(() => {
    void $current?.id;
    scrolled = false;
    saving = null;
    restoring = null;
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
    replaceNotice.set(null);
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

  const plural = $derived(new Intl.PluralRules($language));
  const replaced = $derived($replaceNotice?.count ?? 0);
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

  /** Asks for the name of a new version (FR-012). */
  function openSaveVersion(): void {
    if (saving || !$current || $current.trashed) return;
    const active = document.activeElement;
    // A popover that is open keeps the keys.
    if (active?.closest('.popover-panel')) return;
    saving = { from: active instanceof HTMLElement ? active : null };
  }

  function closeSaveVersion(): void {
    saving?.from?.focus();
    saving = null;
  }

  /** `Mod-5` (FR-016). */
  function toggleHistory(): void {
    if ($methodPane.open && $methodPane.tab === 'history') closeMethodPane();
    else openMethodPane('history');
  }

  /** Closes the preview. The focus goes back to the row of the version, or to the essay. */
  async function leavePreview(): Promise<void> {
    const id = shown!.id;
    closePreview();
    await tick();
    const row = document.querySelector<HTMLElement>(`[data-version="${id}"] .row-main`);
    if (row) row.focus();
    else restoreFocus('editor');
  }

  async function confirmRestore(): Promise<void> {
    const { id } = restoring!;
    restoring = null;
    if (!(await restoreVersion(id))) return;
    await tick();
    restoreFocus('editor');
  }

  /** True when `Escape` must close the preview. A popover, a menu, and a dialog come first. */
  const closesPreview = (event: KeyboardEvent): boolean =>
    !!shown &&
    event.key === 'Escape' &&
    !event.defaultPrevented &&
    !event.isComposing &&
    $editorMode === 'write' &&
    event.target instanceof Element &&
    (event.target === document.body || event.target.closest('[data-pane="editor"]') !== null) &&
    event.target.closest('.popover-panel, [role="menu"], dialog') === null;

  // A preview shows old text, and the guide works on the essay. So the Guide tab and a rebuild
  // close it (merge of 003 and 006, D113).
  $effect(() => {
    if (shown && ($essayHidden || ($methodPane.open && $methodPane.tab === 'guide'))) closePreview();
  });

  // A stored rebuild or finished test shows again after a load (006 FR-032).
  $effect(() => {
    if ($guide && editor && !editor.isDestroyed) resumeView(editor);
  });

  // The guide counts the text of the editor that shows now.
  $effect(() => {
    if (editor && !editor.isDestroyed) return watchGuideProgress(editor);
  });

  const cursorBlock = (at: TipTap) => at.state.doc.maybeChild(at.state.selection.$from.index(0));

  /** Opens the item menu of a block that can have a link. */
  function openItemMenu(blockId?: string): void {
    if (!active || active.isDestroyed || !active.isEditable || $editorMode !== 'write') return;
    if ($essayHidden) return;
    let block = blockId ? undefined : cursorBlock(active);
    active.state.doc.forEach((node) => {
      if (node.attrs.id === blockId) block = node;
    });
    if (block && isLinkedType(block.type.name)) linking = { editor: active, blockId: block.attrs.id };
  }

  /** Opens the outline at the item of the block at the cursor (FR-012). */
  function goToItem(): void {
    if (!active || active.isDestroyed || $editorMode !== 'write' || $essayHidden) return;
    const block = cursorBlock(active);
    const item = block && itemOfBlock(active.state.doc, block.attrs.id);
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

  /** `Mod-Alt-O`. A closed library pane opens first, and it stays open (009 research R14). */
  async function openSwitcher(): Promise<void> {
    showPane('library');
    await tick();
    switcherOpen.set(true);
  }

  function keydown(event: KeyboardEvent): void {
    if (stopsSelectAll(event)) event.preventDefault();
    if (answer || dialogOpen()) return;
    if ($current && active && !active.isDestroyed && findShortcut(event, active)) return;
    if (isModKey(event, 'n')) {
      event.preventDefault();
      if (!event.repeat) void create();
    } else if (isModKey(event, 'e', true)) {
      event.preventDefault();
      if ($current) exportTarget.set({ id: $current.id, title: $current.title });
    } else if (isModKey(event, 'o')) {
      event.preventDefault();
      if (!event.repeat) void startImport();
    } else if (isModAltKey(event, 'o')) {
      event.preventDefault();
      if (!event.repeat) void openSwitcher();
    } else if (isModCode(event, 'Comma', ',')) {
      event.preventDefault();
      appDialog.set('settings');
    } else if (isModCode(event, 'Slash', '/')) {
      event.preventDefault();
      appDialog.set('shortcuts');
    } else if (isModAltKey(event, 'g')) {
      event.preventDefault();
      if ($current) $targetPopover = true;
    } else if (isModCode(event, 'Digit3', '3')) {
      event.preventDefault();
      if ($current) toggleMethodPane();
    } else if (isModCode(event, 'Digit5', '5')) {
      event.preventDefault();
      if ($current) toggleHistory();
    } else if (isModKey(event, 's')) {
      event.preventDefault();
      if (!event.repeat) openSaveVersion();
    } else if (isModCode(event, 'Digit4', '4')) {
      event.preventDefault();
      if ($current) toggleGuideTab();
    } else if (isModKey(event, 'g', true)) {
      event.preventDefault();
      if (!event.repeat) void changeGuide((state) => (state.enabled ? turnOff : turnOn)(state));
    } else if (isModCode(event, 'Enter', 'Enter')) {
      if (!inEssayText(event.target) || event.isComposing) return;
      event.preventDefault();
      if (active) openRewrite(active);
    } else if (isModAltKey(event, 'n')) {
      if (!inEssayText(event.target) || event.isComposing) return;
      event.preventDefault();
      if (!shown && editor && !editor.isDestroyed) void addSentenceNote(editor);
    } else if (isModAltKey(event, 's')) {
      if (!inEssayText(event.target) || event.isComposing) return;
      event.preventDefault();
      if (!shown && editor && !editor.isDestroyed) {
        const tr = saveForLater(editor.state);
        if (tr) editor.view.dispatch(tr);
      }
    } else if (isModAltKey(event, 'r')) {
      event.preventDefault();
      if ($current && !shown && editor) openReorder(editor);
    } else if (isModAltKey(event, 'k')) {
      event.preventDefault();
      if ($current) openItemMenu();
    } else if (isModAltKey(event, 'j')) {
      event.preventDefault();
      if ($current) goToItem();
    } else if (isModKey(event, 'f', true)) {
      event.preventDefault();
      // A rebuild turns the search off, so the method pane stays (006 FR-029).
      if ($essayHidden) return;
      // In a narrow window, this also closes the method pane that covers the list (FR-025).
      showPane('sheetList');
      openSearch();
    } else if (isModKey(event, 'o', true)) {
      event.preventDefault();
      if ($current) openOutline();
    } else if (closesPreview(event)) {
      event.preventDefault();
      void leavePreview();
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
    const offNotice = onEvent('libraries:notice', () => void readNotice());
    void readNotice();
    const offUi = watchUi();
    const offMenu = blockNativeMenu(window);
    const offDrop = guardDrops(window);
    const offMarks = guardArabicMarks(window);
    const offUndo = guardFieldUndo(window);
    const blockMenu = (event: Event) => openItemMenu((event as CustomEvent<string>).detail);
    window.addEventListener(BLOCK_MENU, blockMenu);
    const openNotes = (event: Event) => {
      openMethodPane('notes');
      noteFocus.set({ sentence: (event as CustomEvent<string>).detail });
    };
    window.addEventListener(NOTE_OPEN, openNotes);
    void start().then(welcome);
    return () => {
      window.removeEventListener(BLOCK_MENU, blockMenu);
      window.removeEventListener(NOTE_OPEN, openNotes);
      offMenu();
      offUi();
      offLibrary();
      offClose();
      offNotice();
      offDrop();
      offMarks();
      offUndo();
    };
  });
</script>

<svelte:window onkeydown={keydown} />

<main>
  {#snippet messages()}
    {#if startNotice}
      <Banner kind="info" onclose={() => thenEditor(() => (startNotice = null))}>
        {$t(
          startNotice.kind === 'lastMissing' ? 'libraries.noticeMissing' : 'libraries.noticeFailed',
          {
            name: isolate(startNotice.name),
            folder: isolateLtr(startNotice.folder),
            reason: isolate(startNotice.reason),
          },
        )}
      </Banner>
    {/if}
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

  {#snippet findBar(of: TipTap | undefined, lang: 'en' | 'ar', viewOnly: boolean)}
    {#if of && !of.isDestroyed && $editorMode === 'write' && !$essayHidden}
      <div class="find-anchor">
        <div class="find-place">
          {#key of}
            <FindBar editor={of} {lang} {viewOnly} />
          {/key}
        </div>
      </div>
    {/if}
  {/snippet}

  {#if $sheets}
    <div class="panes">
      <div class="pane library" data-pane="library" data-tour="library" hidden={!$panes.library}>
        <Sidebar />
      </div>
      <div class="pane list" data-pane="sheetList" data-tour="sheet-list" hidden={!$panes.sheetList || covered}>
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
          editor={$current && !$current.trashed && !shown && $editorMode === 'write' && !$essayHidden
            ? editor
            : undefined}
          {scrolled}
          method={!!$current}
          onfind={$current && !$essayHidden ? () => openFind(false) : undefined}
          onrewrite={$current && $editorMode === 'write' && !$essayHidden
            ? () => active && openRewrite(active)
            : undefined}
          onreorder={$current && !shown && $editorMode === 'write' && !$essayHidden
            ? () => editor && openReorder(editor)
            : undefined}
          onsettings={() => appDialog.set('settings')}
          onshortcuts={() => appDialog.set('shortcuts')}
        />
        {#if saving && $current && !$current.trashed && saveAnchor}
          <SaveVersionPopover opener={saveAnchor} onclose={closeSaveVersion} />
        {/if}
        <div bind:this={saveAnchor}></div>
        {@render messages()}
        {#if tourOffer}
          <Banner kind="info" onclose={() => thenEditor(() => (tourOffer = false))}>
            {$t('tour.offer')}
            {#snippet actions()}
              <Button onclick={takeOffer}>{$t('tour.offer.start')}</Button>
            {/snippet}
          </Banner>
        {/if}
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
          <!-- A restore gives a new editor, so its undo history is empty. -->
          {#key `${$current.id} ${$reopens}`}
            {#if shown}
              {#key shown.id}
                <PreviewBanner
                  version={shown}
                  onrestore={$current.trashed ? undefined : () => (restoring = shown)}
                  onclose={leavePreview}
                />
                {@render findBar(previewEditor, shown.lang, true)}
                <div
                  class="scroll"
                  dir={$editorMode !== 'write' ? undefined : shown.lang === 'ar' ? 'rtl' : 'ltr'}
                  onscroll={(event) => (scrolled = event.currentTarget.scrollTop > 0)}
                >
                  <div hidden={$editorMode !== 'write'} dir={$language === 'ar' ? 'rtl' : 'ltr'}>
                    <EssayHeader
                      title={shown.title}
                      topic={shown.topic}
                      lang={shown.lang}
                      preview
                      onchange={() => {}}
                    />
                  </div>
                  <Editor
                    version={shown}
                    lang={shown.lang}
                    topic={shown.topic}
                    oneditor={(created) => (previewEditor = created)}
                  />
                </div>
              {/key}
            {:else}
              {@render findBar(editor, $current.lang, $current.trashed || $locked)}
            {/if}
            <!-- In Write, the scrollbar is at the end side of the essay. There it does not cover
                 the handle and the link bars. Rewrite and Reorder keep the interface direction. -->
            <!-- Until the guide loads, the essay does not show: a rebuild can hide its text
                 (006 FR-029). It keeps the focus, so it is not `hidden`. -->
            <div
              class={['scroll', { held: $essayHeld }]}
              hidden={!!shown || $essayHidden || $editorMode === 'draft'}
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
                active={!shown}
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
            {#if editor && !shown}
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

      {#if method && active && $current}
        <div class={['pane', 'method', { covering: covered }]} data-pane="method">
          {#key active}
            <MethodPane
              editor={active}
              topic={shown?.topic ?? $current.topic}
              lang={shown?.lang ?? $current.lang}
              version={shown ?? undefined}
              essayLang={$current.lang}
            />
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

  <Toast store={openingNotice} message="libraries.opening" onundo={null} />

  <Toast store={historyNotice} message="history.saved" onundo={null} />

  <Toast store={restoredNotice} message="history.restored" onundo={null} />

  <Toast
    store={replaceNotice}
    message={`find.replaced.count.${plural.select(replaced)}` as MessageKey}
    values={{ count: formatNumber(replaced) }}
    onundo={() => editor && undo(editor.state, editor.view.dispatch)}
  />

  {#if $appDialog === 'settings'}
    <Settings onclose={() => appDialog.set(null)} />
  {/if}

  {#if $exportTarget}
    <ExportDialog
      sheet={$exportTarget}
      onclose={() => exportTarget.set(null)}
      ondone={showExported}
    />
  {/if}

  {#if $importReport}
    <ImportReport report={$importReport} onclose={closeImportReport} />
  {/if}

  {#if $appDialog === 'shortcuts'}
    <ShortcutList onclose={() => appDialog.set(null)} />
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

  {#if restoring}
    <ConfirmDialog
      title={$t('history.restore.title')}
      message={restoreMessage}
      confirmLabel={$t('history.restore.confirm')}
      cancelLabel={$t('dialog.cancel')}
      variant="primary"
      onconfirm={confirmRestore}
      oncancel={() => (restoring = null)}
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

  <TourLayer />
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

  /* The find bar lies over the essay text. At the top of the essay, the text starts below it. */
  .find-anchor {
    position: relative;
    z-index: var(--layer-bar);
  }

  .find-place {
    position: absolute;
    inset-inline: var(--space-4);
    inset-block-start: 0;
  }

  .find-anchor:has(:global(.find-bar)) + .scroll {
    padding-block-start: var(--size-bar);
  }

  .find-anchor:has(:global(.row + .row)) + .scroll {
    padding-block-start: calc(var(--size-bar) * 2);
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
