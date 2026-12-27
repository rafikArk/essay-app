<!--
  The versions of one sentence, in place of the essay column
  (specs/002-method-tools/contracts/screens.md "Rewrite mode"). The sentence is the one at the
  cursor of the essay editor. To show another sentence, make a new component.
-->
<script lang="ts">
  import type { Editor, JSONContent } from '@tiptap/core';
  import type { Node as ProseNode } from '@tiptap/pm/model';
  import { redo, undo } from '@tiptap/pm/history';
  import { TextSelection, type Transaction } from '@tiptap/pm/state';
  import { flushSync, onMount, tick, untrack } from 'svelte';
  import { createVersionEditor, setVersionContent } from '../../editor/createVersionEditor';
  import { formatNumber, language, t, type MessageKey } from '../../i18n';
  import {
    addVersion,
    chooseVersion,
    deleteVersion,
    editVersion,
    ensureSentenceId,
  } from '../../method/commands';
  import {
    markedRange,
    ownerOf,
    sentenceAt,
    sentenceAtPos,
    versionCount,
    versionsOf,
  } from '../../method/query';
  import { dialogOpen } from '../../shortcuts';
  import { choiceNotice, editorMode } from '../../stores/ui';
  import type { EssayLang } from '../../text/bidi';
  import { showNotice } from '../../ui/undoNotice';
  import Button from '../Button.svelte';
  import VersionCard from './VersionCard.svelte';

  let { editor, topic, lang }: { editor: Editor; topic: string; lang: EssayLang } = $props();

  // The essay editor does not change for one component.
  const essay = untrack(() => editor);
  const essayLang = untrack(() => lang);

  // Undo moves the essay selection. So the start of the sentence moves through each change here.
  const first = sentenceAt(essay.state);
  let start = first ? first.blockPos + 1 + first.range.from : 0;
  let id = first?.id ?? null;

  /** The JSON of some inline content, with no sentence marks. */
  const inline = (block: ProseNode, from: number, to: number): JSONContent[] =>
    ((block.content.cut(from, to).toJSON() ?? []) as JSONContent[]).map((node) =>
      node.marks
        ? { ...node, marks: node.marks.filter((mark) => mark.type !== 'sentenceRef') }
        : node,
    );

  function footnotesBefore(doc: ProseNode, to: number): number {
    let count = 0;
    doc.descendants((node, pos) => {
      if (node.type.name === 'footnote' && pos < to) count++;
      return pos < to;
    });
    return count;
  }

  function read() {
    if (!first) return null;
    const { doc } = essay.state;
    // The id finds the sentence after a change that moves it.
    const owner = id ? ownerOf(doc, id, essayLang) : undefined;
    const at = owner ? owner.blockPos + 1 + owner.range.from : start;
    const found = sentenceAtPos(doc, Math.min(at, doc.content.size), essayLang);
    if (!found) return null;
    const { blockPos, range } = found;
    id = found.id;
    start = blockPos + 1 + range.from;
    const block = doc.nodeAt(blockPos)!;
    // The chosen version is the marked text (D108).
    const live = (id && markedRange(block, [id])) || range;
    const chosenContent = inline(block, live.from, live.to);
    const list = (id && versionsOf(doc)[id]?.list) || [null];
    const text = block.textBetween(live.from, live.to, '', (leaf) =>
      leaf.type.name === 'hardBreak' ? ' ' : '',
    );
    return {
      blockPos,
      range,
      chosen: list.indexOf(null),
      versions: list.map((content) => content ?? chosenContent),
      count: versionCount(doc, id, text),
      footnotes: footnotesBefore(doc, blockPos + 1 + live.from),
      paragraph: inline(block, 0, block.content.size),
      paragraphFootnotes: footnotesBefore(doc, blockPos),
    };
  }

  let view = $state.raw(read());
  let readOnly = $state(!essay.isEditable);
  /** A change that is not from the focused field raises it. Then the fields load again. */
  let revision = $state(0);
  /** The first transaction of the edit of one field. One undo reverses the whole edit. */
  let session: { slot: number; tr: Transaction } | null = null;
  /** The version that had the focus last. */
  let focused: number | null = null;
  let cards = $state<ReturnType<typeof VersionCard>[]>([]);
  let paragraphElement = $state<HTMLDivElement>();
  let paragraph: Editor | undefined;

  const plural = $derived(new Intl.PluralRules($language));
  const countText = $derived(
    view
      ? $t(`rewrite.count.${plural.select(view.count)}` as MessageKey, {
          count: formatNumber(view.count),
        })
      : '',
  );

  function dispatch(tr: Transaction): void {
    essay.view.dispatch(tr);
  }

  /** Gives the id of the sentence. The first add or edit makes it. */
  function ensureId(): Transaction | undefined {
    if (id !== null || !view) return undefined;
    const tr = ensureSentenceId(essay.state, view.blockPos, view.range);
    if (tr) dispatch(tr.setMeta('versionField', true));
    return tr ?? undefined;
  }

  function edit(slot: number, content: JSONContent[]): void {
    const made = ensureId();
    if (id === null) return;
    const join = made ?? (session?.slot === slot ? session.tr : undefined);
    const tr = editVersion(essay.state, id, slot, content, join);
    // Null for an empty chosen version. The essay keeps the earlier text.
    if (tr) dispatch(tr.setMeta('versionField', true));
    const head = join ?? tr;
    session = head ? { slot, tr: head } : null;
  }

  function endEdit(): void {
    session = null;
    revision++;
  }

  async function focusCard(slot: number): Promise<void> {
    await tick();
    cards[slot]?.focus();
  }

  function add(): void {
    if (!view || readOnly) return;
    const after = Math.min(focused ?? view.chosen, view.versions.length - 1);
    const content = view.versions[after];
    const made = ensureId();
    if (id === null) return;
    const tr = addVersion(essay.state, id, after, content, made);
    if (!tr) return;
    dispatch(tr);
    void focusCard(tr.getMeta('slot'));
  }

  function choose(slot: number): void {
    const result = id === null ? null : chooseVersion(essay.state, id, slot);
    if (!result) return;
    dispatch(result.tr);
    // After the change, because each change of the essay closes the toast.
    const notes = result.notice ?? [];
    choiceNotice.set({ ...showNotice(0, formatNumber(slot + 1)), notes });
    void focusCard(slot);
  }

  function remove(slot: number): void {
    const tr = id === null ? null : deleteVersion(essay.state, id, slot);
    if (!tr) return;
    dispatch(tr);
    void focusCard(Math.max(slot - 1, 0));
  }

  function history(back: boolean): void {
    (back ? redo : undo)(essay.state, essay.view.dispatch);
    session = null;
  }

  /** Shows the essay, with the cursor in the sentence. */
  function close(): void {
    if (view) {
      const at = TextSelection.create(essay.state.doc, start);
      essay.view.dispatch(essay.state.tr.setSelection(at));
    }
    editorMode.set('write');
    flushSync();
    essay.view.focus();
    essay.commands.scrollIntoView();
  }

  /** The keys of the mode. They run before the keys of the version fields. */
  function keydown(event: KeyboardEvent): void {
    const target = event.target as Element;
    // A menu and a dialog have their own keys.
    if (event.isComposing || event.metaKey || target.closest('[role="menu"], dialog')) return;
    const { key, ctrlKey: ctrl, shiftKey: shift, altKey: alt } = event;
    const card = target.closest('.version-card');
    const slot = cards.findIndex((_, i) => card?.parentElement?.children[i] === card);
    const plain = !ctrl && !shift && !alt;
    if (key === 'Escape' && plain) close();
    else if (key === 'Enter' && ctrl && !shift && !alt) add();
    else if (key === 'Enter' && ctrl && shift && !alt) {
      if (slot >= 0) choose(slot);
    } else if (key === 'Backspace' && ctrl && shift && !alt) {
      if (slot >= 0) remove(slot);
    } else if ((key === 'ArrowUp' || key === 'ArrowDown') && plain) {
      const way = key === 'ArrowUp' ? 'up' : 'down';
      const next = cards[slot + (way === 'up' ? -1 : 1)];
      if (slot < 0 || !next || !target.closest('.ProseMirror') || !cards[slot].atEdge(way)) return;
      next.focus(way === 'up' ? 'end' : 'start');
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** Escape also closes Rewrite when no part of the window has the focus. */
  function bodyKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && event.target === document.body && !dialogOpen()) close();
  }

  onMount(() => {
    if (!view) {
      editorMode.set('write');
      return;
    }
    paragraph = createVersionEditor({
      element: paragraphElement!,
      content: view.paragraph,
      lang: essayLang,
      readOnly: true,
      label: $t('rewrite.paragraph'),
      footnotesBefore: () => view?.paragraphFootnotes ?? 0,
      marked: () => view?.range ?? null,
    });

    const changed = ({ transaction }: { transaction: Transaction }) => {
      readOnly = !essay.isEditable;
      if (!transaction.docChanged) return;
      start = transaction.mapping.map(start, -1);
      view = read();
      // The sentence is gone, for example after an undo.
      if (!view) return close();
      setVersionContent(paragraph!, view.paragraph);
      if (transaction.getMeta('versionField') === undefined) {
        session = null;
        revision++;
      }
    };
    essay.on('transaction', changed);
    cards[view.chosen]?.focus();
    return () => {
      essay.off('transaction', changed);
      paragraph?.destroy();
    };
  });
</script>

<svelte:window onkeydown={bodyKeydown} />

<!-- The keys come from the fields and the buttons inside. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
    data-tour="rewrite-view"
  class={['rewrite', { noticed: $choiceNotice }]}
  aria-label={$t('rewrite.label')}
  onkeydowncapture={keydown}
>
  {#if topic}
    <p class="topic" dir={essayLang === 'ar' ? 'rtl' : 'ltr'} lang={essayLang}>{topic}</p>
  {/if}
  {#if view}
    <div class="rewrite-paragraph" bind:this={paragraphElement}></div>
    <p class="count">{countText}</p>
    <div class="versions" role="list">
      {#each view.versions as content, slot (slot)}
        <VersionCard
          bind:this={cards[slot]}
          number={slot + 1}
          {content}
          {revision}
          lang={essayLang}
          chosen={slot === view.chosen}
          {readOnly}
          footnotesBefore={view.footnotes}
          onedit={(changed) => edit(slot, changed)}
          onhistory={history}
          onfocus={() => (focused = slot)}
          onblur={endEdit}
          onchoose={() => choose(slot)}
          ondelete={() => remove(slot)}
        />
      {/each}
    </div>
    <div class="actions">
      <Button variant="primary" disabled={readOnly} onclick={add}>{$t('rewrite.add')}</Button>
      <Button variant="secondary" onclick={close}>{$t('rewrite.close')}</Button>
    </div>
  {/if}
</section>

<style>
  .rewrite {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block: var(--space-6);
    padding-inline: var(--column-padding);
  }

  /* The toast covers the end of the column. This room lets the buttons scroll clear of it. */
  .rewrite.noticed {
    padding-block-end: calc(var(--space-16) + var(--space-12));
  }

  p {
    margin: 0;
  }

  /* As the topic of the essay header (FR-001). */
  .topic {
    font-family: var(--font-text);
    font-size: var(--text-body);
    line-height: var(--line-body);
    color: var(--color-text-muted);
    text-align: start;
    unicode-bidi: isolate;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .count {
    color: var(--color-text-muted);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .versions {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .actions {
    display: flex;
    gap: var(--space-2);
  }
</style>
