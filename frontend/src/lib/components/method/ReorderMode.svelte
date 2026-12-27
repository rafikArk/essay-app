<!--
  The sentences, paragraphs, or sections of the essay as rows, in place of the essay column
  (specs/002-method-tools/contracts/screens.md "Reorder mode"). Each move is one change of the
  essay editor, so one undo reverses it.
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import type { Node as ProseNode } from '@tiptap/pm/model';
  import { redo, undo } from '@tiptap/pm/history';
  import { TextSelection, type Transaction } from '@tiptap/pm/state';
  import { flushSync, onMount, tick, untrack } from 'svelte';
  import { get } from 'svelte/store';
  import { formatNumber, language, t, type MessageKey } from '../../i18n';
  import { noteRefs, sentencePlaces } from '../../method/noteRefs';
  import { itemOfBlock, linkedBlocks, outlineItems, subtreeEnd } from '../../method/query';
  import { moveBlock, moveSection, moveSentence, sentenceUnits } from '../../method/reorder';
  import { dialogOpen, isModKey } from '../../shortcuts';
  import { notes } from '../../stores/notes';
  import { editorMode } from '../../stores/ui';
  import type { EssayLang } from '../../text/bidi';
  import { reorderLevel } from '../../method/modes';
  import Button from '../Button.svelte';
  import EmptyState from '../EmptyState.svelte';
  import ReorderRow from './ReorderRow.svelte';
  import TabList from './TabList.svelte';

  let { editor, topic, lang }: { editor: Editor; topic: string; lang: EssayLang } = $props();

  // The essay editor does not change for one component.
  const essay = untrack(() => editor);
  const essayLang = untrack(() => lang);

  const levels = ['sentences', 'paragraphs', 'sections'] as const;
  type Level = (typeof levels)[number];

  interface Row {
    text: string;
    label?: string;
    meta?: string;
    /** A sentence with notes. */
    noted?: boolean;
    /** The place of the cursor for this row, or -1. */
    at: number;
    /** The block id or the item id. */
    id?: string;
  }

  /** The paragraph of the Sentences level. */
  interface Paragraph {
    node: ProseNode;
    pos: number;
  }

  function atCursor(): Paragraph | null {
    const from = essay.state.selection.$from;
    if (from.parent.type.name !== 'paragraph') return null;
    return { node: from.parent, pos: from.before() };
  }

  let doc = $state.raw(essay.state.doc);
  let readOnly = $state(!essay.isEditable);
  let paragraph = $state.raw(atCursor());
  let level = $state<Level>(untrack(() => get(reorderLevel) ?? (paragraph ? 'sentences' : 'paragraphs')));
  let selected = $state(0);
  /** The row of the Sentences level while another level shows. */
  let sentence = 0;
  /** The text of the live region. */
  let moved = $state('');
  let drag = $state.raw<{ from: number; gap: number } | null>(null);
  let section = $state<HTMLElement>();

  const plain = (node: ProseNode, from: number, to: number, hardBreak: string): string =>
    node.textBetween(from, to, '\n', (leaf) => (leaf.type.name === 'hardBreak' ? hardBreak : ''));

  const plural = $derived(new Intl.PluralRules($language));
  const count = (key: 'subItems' | 'blocks', n: number): string =>
    $t(`reorder.${key}.count.${plural.select(n)}` as MessageKey, { count: formatNumber(n) });

  /** The end of each sentence with notes. */
  const noteEnds = $derived.by(() => {
    const live = noteRefs(doc).sentences;
    const ids = ($notes ?? []).flatMap((n) =>
      n.target.kind === 'sentence' ? (live.get(n.target.ref!) ?? []) : [],
    );
    return [...sentencePlaces(doc, essayLang, new Set(ids)).values()].map((place) => place.end);
  });

  function sentenceRows(): Row[] {
    if (!paragraph) return [];
    const { node, pos } = paragraph;
    return sentenceUnits(node, essayLang).map(({ from, to }) => ({
      text: plain(node, from, to, ' '),
      at: pos + 1 + from,
      noted: noteEnds.some((end) => end > pos + 1 + from && end <= pos + 1 + to),
    }));
  }

  function paragraphRows(): Row[] {
    const found: Row[] = [];
    doc.forEach((node, offset) => {
      const id = node.attrs.id as string;
      const first = plain(node, 0, node.content.size, '\n').split('\n')[0];
      found.push({
        text: first || $t('outline.noText'),
        label: itemOfBlock(doc, id)?.text || undefined,
        at: offset + 1,
        id,
      });
    });
    return found;
  }

  function sectionRows(): Row[] {
    const items = outlineItems(doc);
    return items.flatMap((item, i) => {
      if (item.level !== 1) return [];
      const linked = new Set(linkedBlocks(doc, item.id, true));
      let at = -1;
      doc.forEach((node, offset) => {
        if (at < 0 && linked.has(node.attrs.id)) at = offset + 1;
      });
      const meta = [
        count('subItems', subtreeEnd(items, i) - i - 1),
        count('blocks', linked.size),
      ].join(' · ');
      return [{ text: item.text || $t('outline.noText'), meta, at, id: item.id }];
    });
  }

  const rows = $derived.by(() => {
    if (level === 'sentences') return sentenceRows();
    return level === 'paragraphs' ? paragraphRows() : sectionRows();
  });
  // One row has no other place.
  const empty = $derived(rows.length < 2);

  /** The place of the drop, as a row index. */
  const target = $derived(drag && (drag.gap > drag.from ? drag.gap - 1 : drag.gap));

  function dropLine(index: number): 'before' | 'after' | undefined {
    if (!drag || target === drag.from) return undefined;
    if (drag.gap === index) return 'before';
    return drag.gap === rows.length && index === rows.length - 1 ? 'after' : undefined;
  }

  /** The first paragraph in the top-level block at `pos`. */
  function paragraphIn(pos: number): Paragraph | null {
    const place = essay.state.doc.resolve(pos);
    const start = place.before(1);
    const block = essay.state.doc.nodeAt(start)!;
    if (block.type.name === 'paragraph') return { node: block, pos: start };
    let found: Paragraph | null = null;
    block.descendants((node, offset) => {
      if (!found && node.type.name === 'paragraph') found = { node, pos: start + 1 + offset };
      return !found;
    });
    return found;
  }

  function select(index: number): void {
    if (index < 0 || index >= rows.length) return;
    selected = index;
    const { at } = rows[index];
    if (level === 'sentences' || at < 0) return;
    // The Sentences level shows the paragraph of the selected row.
    const next = paragraphIn(at);
    if (next?.node === paragraph?.node) return;
    paragraph = next;
    sentence = 0;
  }

  /** The row of the current paragraph at a level. */
  function rowOfParagraph(of: Level): number {
    if (of === 'sentences') return sentence;
    if (!paragraph) return 0;
    const block = doc.resolve(paragraph.pos + 1).node(1);
    if (of === 'paragraphs') return doc.resolve(paragraph.pos + 1).index(0);
    const items = outlineItems(doc);
    let at = items.findIndex((item) => item.id === block.attrs.outlineItem);
    while (at > 0 && items[at].level > 1) at--;
    const id = items[at]?.id;
    return Math.max(
      sectionRows().findIndex((row) => row.id === id),
      0,
    );
  }

  async function focusRow(): Promise<void> {
    await tick();
    const row = section?.querySelectorAll<HTMLElement>('.row-main')[selected];
    (row ?? section?.querySelector<HTMLElement>('.empty button'))?.focus();
  }

  function showLevel(next: Level): void {
    if (next === level) return;
    if (level === 'sentences') sentence = selected;
    drag = null;
    selected = rowOfParagraph(next);
    level = next;
  }

  function command(from: number, to: number): Transaction | null {
    const { state } = essay;
    if (level === 'sentences') {
      return paragraph && moveSentence(state, paragraph.pos, from, to);
    }
    const id = rows[from]?.id;
    if (!id) return null;
    return level === 'paragraphs' ? moveBlock(state, id, to) : moveSection(state, id, to);
  }

  function move(from: number, to: number): void {
    const tr = command(from, to);
    if (!tr) return;
    const values = { n: formatNumber(to + 1), total: formatNumber(rows.length) };
    essay.view.dispatch(tr);
    select(Math.min(to, rows.length - 1));
    moved = $t('reorder.moved', values);
    void focusRow();
  }

  function history(back: boolean): void {
    (back ? undo : redo)(essay.state, essay.view.dispatch);
    moved = '';
    void focusRow();
  }

  /** Shows the essay. With a position, the cursor goes there. */
  function close(at = -1): void {
    editorMode.set('write');
    flushSync();
    if (at >= 0) {
      const selection = TextSelection.near(essay.state.doc.resolve(at));
      essay.view.dispatch(essay.state.tr.setSelection(selection));
    }
    essay.view.focus();
    essay.commands.scrollIntoView();
  }

  /** The keys of the mode. They run before the keys of the tabs and the rows. */
  function keydown(event: KeyboardEvent): void {
    if (event.isComposing || event.metaKey) return;
    const { key, ctrlKey: ctrl, shiftKey: shift, altKey: alt } = event;
    const bare = !ctrl && !shift && !alt;
    const onRow = (event.target as Element).closest('.row-main') !== null;
    const step = key === 'ArrowUp' || key === 'PageUp' ? -1 : 1;
    const arrow = key === 'ArrowUp' || key === 'ArrowDown';
    if (key === 'Escape' && bare) {
      if (drag) drag = null;
      else close();
    } else if ((key === 'PageUp' || key === 'PageDown') && ctrl && !shift && !alt) {
      showLevel(levels[(levels.indexOf(level) + step + levels.length) % levels.length]);
      void focusRow();
    } else if (isModKey(event, 'z')) history(true);
    else if (isModKey(event, 'z', true) || isModKey(event, 'y')) history(false);
    else if (onRow && arrow && bare) {
      select(selected + step);
      void focusRow();
    } else if (onRow && arrow && alt && shift && !ctrl) move(selected, selected + step);
    else if (onRow && key === 'Enter' && bare) close(rows[selected].at);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** Escape also closes Reorder when no part of the window has the focus. */
  function bodyKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && event.target === document.body && !dialogOpen()) close();
  }

  function startDrag(event: PointerEvent, index: number): void {
    if (event.button !== 0) return;
    // No text selection during the drag.
    event.preventDefault();
    select(index);
    drag = { from: index, gap: index };
    void focusRow();
  }

  function pointermove(event: PointerEvent): void {
    if (!drag || !section) return;
    const found = [...section.querySelectorAll('.reorder-row')].map((row) =>
      row.getBoundingClientRect(),
    );
    const gap = found.filter((box) => box.top + box.height / 2 < event.clientY).length;
    drag = { from: drag.from, gap };
    // A long list scrolls when the pointer is near an edge.
    const scroller = section.closest('.scroll');
    if (!scroller) return;
    const box = scroller.getBoundingClientRect();
    const edge = 40;
    if (event.clientY < box.top + edge) scroller.scrollTop -= edge / 2;
    else if (event.clientY > box.bottom - edge) scroller.scrollTop += edge / 2;
  }

  function pointerup(): void {
    if (!drag) return;
    const { from } = drag;
    const to = target!;
    drag = null;
    if (to !== from) move(from, to);
  }

  /** Finds the paragraph again after a change of the essay. */
  function follow({ node, pos }: Paragraph, tr: Transaction): Paragraph | null {
    const next = tr.doc;
    const mapped = tr.mapping.map(pos);
    if (next.nodeAt(mapped) === node) return { node, pos: mapped };
    // A block move takes the same node to a different place.
    let found: number | undefined;
    next.descendants((child, at) => {
      if (child === node) found ??= at;
      return found === undefined && !child.isTextblock;
    });
    if (found !== undefined) return { node, pos: found };
    // A sentence move changes the node at its place.
    const place = next.resolve(Math.min(tr.mapping.map(pos + 1, -1), next.content.size));
    return place.parent.type.name === 'paragraph' ? { node: place.parent, pos: place.before() } : null;
  }

  onMount(() => {
    selected =
      level === 'paragraphs'
        ? essay.state.selection.$from.index(0)
        : // The last sentence that starts before the cursor.
          Math.max(rows.filter((row) => row.at <= essay.state.selection.from).length - 1, 0);
    const changed = ({ transaction }: { transaction: Transaction }) => {
      // Restore sends an empty transaction (createEditor.ts `setEditable`).
      readOnly = !essay.isEditable;
      if (!transaction.docChanged) return;
      if (paragraph) paragraph = follow(paragraph, transaction);
      doc = transaction.doc;
      drag = null;
      selected = Math.max(Math.min(selected, rows.length - 1), 0);
    };
    essay.on('transaction', changed);
    void focusRow();
    return () => {
      essay.off('transaction', changed);
    };
  });
</script>

<svelte:window
  onkeydown={bodyKeydown}
  onpointermove={pointermove}
  onpointerup={pointerup}
  onpointercancel={() => (drag = null)}
/>

<!-- The keys come from the tabs, the rows, and the buttons inside. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section
  data-tour="reorder-view"
  class="reorder"
  tabindex="-1"
  aria-label={$t('reorder.label')}
  onkeydowncapture={keydown}
  bind:this={section}
>
  {#if topic}
    <p class="topic" dir={essayLang === 'ar' ? 'rtl' : 'ltr'} lang={essayLang}>{topic}</p>
  {/if}
  <div class="levels">
    <TabList
      tabs={levels.map((id) => ({ id, name: $t(`reorder.${id}`) }))}
      selected={level}
      label={$t('reorder.level')}
      prefix="reorder"
      onselect={(id) => showLevel(id as Level)}
    />
  </div>
  <div role="tabpanel" id="reorder-panel-{level}" aria-labelledby="reorder-tab-{level}">
    {#if empty}
      <EmptyState
        icon="reorder"
        title={$t('empty.reorder.title')}
        reason={$t('empty.reorder.reason')}
        action={{
          label: $t('empty.reorder.action'),
          shortcut: 'reorder.close',
          onclick: () => close(),
        }}
      />
    {:else}
      <div class="rows list-pane" role="list">
        {#each rows as row, index (index)}
          <ReorderRow
            text={row.text}
            label={row.label}
            meta={row.meta}
          noted={row.noted}
            lang={essayLang}
            oneLine={level === 'paragraphs'}
            selected={index === selected}
            dragging={drag?.from === index}
            drop={dropLine(index)}
            {readOnly}
            onselect={() => select(index)}
            ongrip={(event) => startDrag(event, index)}
          />
        {/each}
      </div>
    {/if}
  </div>
  <p class="moved" aria-live="polite">{moved}</p>
  {#if !empty}
    <div>
      <Button variant="secondary" onclick={() => close()}>{$t('reorder.close')}</Button>
    </div>
  {/if}
</section>

<style>
  .reorder {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block: var(--space-6);
    padding-inline: var(--column-padding);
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

  .levels {
    display: flex;
  }

  .rows {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  /* For a screen reader only. */
  .moved {
    position: absolute;
    overflow: hidden;
    inline-size: 1px;
    block-size: 1px;
    clip-path: inset(100%);
  }
</style>
