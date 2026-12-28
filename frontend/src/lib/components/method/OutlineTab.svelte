<!--
  The outline of the essay (FR-002 to FR-013). Each change is one command of `commands.ts`.
  The field of an item sends its text while the writer types, and one undo reverses the whole
  edit of the field.
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { redo, undo } from '@tiptap/pm/history';
  import { TextSelection, type Transaction } from '@tiptap/pm/state';
  import { flushSync, onMount, tick, untrack } from 'svelte';
  import { fromAction } from 'svelte/attachments';
  import { writable } from 'svelte/store';
  import type { EssayVersion } from '../../api/history';
  import { isLinkedType } from '../../editor/extensions/outline-link';
  import { t } from '../../i18n';
  import { addNote } from '../../method/addNote';
  import {
    addItem,
    deleteItem,
    editItem,
    indentItem,
    linkBlock,
    moveItem,
    outdentItem,
    setSectionColor,
    toggleCollapsed,
    writeFromItem,
  } from '../../method/commands';
  import {
    linkedBlocks,
    outlineItems,
    outlineStats,
    subtreeEnd,
    writtenItems,
  } from '../../method/query';
  import type { OutlineItem, SectionColor } from '../../method/types';
  import { isModAltKey, keysOf } from '../../shortcuts';
  import { linkHover } from '../../stores/linkHover';
  import { notes } from '../../stores/notes';
  import { previewNotes } from '../../stores/preview';
  import { editorMode, outlineFocus } from '../../stores/ui';
  import type { EssayLang } from '../../text/bidi';
  import { showNotice, type UndoNotice } from '../../ui/undoNotice';
  import BidiText from '../BidiText.svelte';
  import Button from '../Button.svelte';
  import EmptyState from '../EmptyState.svelte';
  import type { MenuItem } from '../Menu.svelte';
  import Toast from '../Toast.svelte';
  import { tooltip } from '../Tooltip';
  import OutlineRow from './OutlineRow.svelte';

  let {
    editor,
    topic,
    lang,
    place = 'pane',
    version,
  }: {
    editor: Editor;
    topic: string;
    lang: EssayLang;
    /** `essay`: the outline takes the place of the essay column, and shows no essay text. */
    place?: 'pane' | 'essay';
    /** The editor holds this version, so its notes mark the items. */
    version?: EssayVersion;
  } = $props();

  // The rebuild hides the essay (006 FR-029, plan D6).
  const essay = $derived(place === 'essay');

  const COLORS: (SectionColor | null)[] = [
    null,
    'red',
    'orange',
    'yellow',
    'green',
    'teal',
    'blue',
    'purple',
    'gray',
  ];
  /** The longest time that typed text waits before it goes to the document. */
  const COMMIT_MS = 500;
  /** The counts and the written marks change at most this often. */
  const COUNT_MS = 250;

  let root: HTMLElement;
  let start: HTMLElement;
  let end: HTMLElement;

  const first = untrack(() => editor);
  let doc = $state.raw(first.state.doc);
  let readOnly = $state(!first.isEditable);
  let cursorBlock = $state(0);
  let written = $state.raw(writtenItems(first.state.doc));
  /** The first transaction of the edit in the focused field. */
  let session: { id: string; tr: Transaction } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let countTimer: ReturnType<typeof setTimeout> | undefined;
  const notice = writable<UndoNotice | null>(null);
  /** The dragged item, and the place of the drop among its siblings. */
  let drag = $state.raw<{ id: string; gap: number | null } | null>(null);

  const items = $derived(outlineItems(doc));
  const count = $derived(outlineStats(doc).topLevel);
  const noted = $derived(
    new Set(
      (version ? previewNotes(version) : ($notes ?? [])).flatMap((n) =>
        n.target.kind === 'item' ? [n.target.ref] : [],
      ),
    ),
  );
  const current = $derived(doc.maybeChild(cursorBlock)?.attrs.outlineItem as string | undefined);
  // The items that show, with the number and the color of their section.
  const rows = $derived.by(() => {
    let section = 0;
    let color: SectionColor | null = null;
    let hidden = 4;
    return items.flatMap((item, index) => {
      if (item.level === 1) {
        section++;
        color = item.color;
      }
      if (item.level > hidden) return [];
      hidden = item.collapsed ? item.level : 4;
      const hasChildren = subtreeEnd(items, index) > index + 1;
      return [{ item, number: index + 1, section, color, hasChildren }];
    });
  });

  /** The items with the same parent as the item. */
  function siblingsOf(id: string): OutlineItem[] {
    const at = items.findIndex((item) => item.id === id);
    if (at < 0) return [];
    const { level } = items[at];
    let first = at;
    while (first > 0 && items[first - 1].level >= level) first--;
    const after = items.findIndex((item, i) => i > at && item.level < level);
    return items.slice(first, after < 0 ? items.length : after).filter((i) => i.level === level);
  }

  /** The ids of the item and its sub-items. */
  function subtree(id: string): string[] {
    const at = items.findIndex((item) => item.id === id);
    return at < 0 ? [] : items.slice(at, subtreeEnd(items, at)).map((item) => item.id);
  }

  const dragged = $derived(new Set(drag ? subtree(drag.id) : []));

  /** The row with the drop line. No line shows when the item keeps its place. */
  const dropLine = $derived.by(() => {
    if (!drag || drag.gap === null) return undefined;
    const siblings = siblingsOf(drag.id);
    const from = siblings.findIndex((item) => item.id === drag!.id);
    if (drag.gap === from || drag.gap === from + 1) return undefined;
    const next = siblings[drag.gap];
    if (next) return { id: next.id, side: 'before' as const };
    // After the last sibling, the line goes below its last row that shows.
    const under = new Set(subtree(siblings.at(-1)!.id));
    // A parent that collapses during the drag hides all the siblings.
    const last = rows.filter((row) => under.has(row.item.id)).at(-1);
    return last && { id: last.item.id, side: 'after' as const };
  });

  function startDrag(event: PointerEvent, id: string): void {
    if (event.button !== 0 || readOnly) return;
    // No text selection during the drag. The focused field keeps the focus.
    event.preventDefault();
    drag = { id, gap: null };
  }

  /** The place of the drop among the siblings at the pointer, or null where there is none. */
  function gapAt(id: string, { clientX: x, clientY: y }: PointerEvent): number | null {
    const boxOf = (id: string) =>
      root.querySelector(`[data-row="${id}"]`)?.getBoundingClientRect();
    // Each sibling is one block with its sub-items that show.
    const blocks = siblingsOf(id).flatMap((sibling) => {
      const boxes = subtree(sibling.id).flatMap((id) => boxOf(id) ?? []);
      return boxes.length ? [{ top: boxes[0].top, bottom: boxes.at(-1)!.bottom }] : [];
    });
    // Outside the list, or outside the items with the same parent, there is no place.
    const list = root.querySelector(':scope > ul')?.getBoundingClientRect();
    if (!list || x < list.left || x > list.right) return null;
    if (!blocks.length || y < blocks[0].top || y > blocks.at(-1)!.bottom) return null;
    return blocks.filter((box) => (box.top + box.bottom) / 2 < y).length;
  }

  function pointermove(event: PointerEvent): void {
    if (!drag) return;
    // The release did not reach the window.
    if (event.buttons === 0) {
      drag = null;
      return;
    }
    const y = event.clientY;
    drag = { id: drag.id, gap: gapAt(drag.id, event) };
    // A long list scrolls when the pointer is near an edge.
    const scroller = essay ? root.parentElement! : root;
    const box = scroller.getBoundingClientRect();
    const edge = 40;
    if (y < box.top + edge) scroller.scrollTop -= edge / 2;
    else if (y > box.bottom - edge) scroller.scrollTop += edge / 2;
  }

  function pointerup(event: PointerEvent): void {
    if (!drag) return;
    const { id } = drag;
    const gap = gapAt(id, event);
    drag = null;
    if (gap === null || readOnly) return;
    const from = siblingsOf(id).findIndex((item) => item.id === id);
    const to = gap > from ? gap - 1 : gap;
    if (from < 0 || to === from) return;
    // The move of the rows can take the focus from a field of another item also.
    const focused = (document.activeElement as HTMLElement | null)?.dataset.item;
    keep(focused ?? id, () => moveItem(editor.state, id, to));
  }

  function dragKey(event: KeyboardEvent): void {
    if (!drag || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    drag = null;
  }

  onMount(() => {
    const changed = ({ transaction }: { transaction: Transaction }) => {
      const state = editor.state;
      readOnly = !editor.isEditable;
      cursorBlock = state.selection.$from.index(0);
      if (!transaction.docChanged) return;
      if (drag && !outlineItems(state.doc).some((item) => item.id === drag!.id)) drag = null;
      doc = state.doc;
      // A change that is not from the focused field ends its undo step.
      if (transaction.getMeta('outlineField') === undefined) session = null;
      notice.set(null);
      countTimer ??= setTimeout(() => {
        countTimer = undefined;
        written = writtenItems(editor.state.doc);
      }, COUNT_MS);
    };
    editor.on('transaction', changed);
    return () => {
      editor.off('transaction', changed);
      clearTimeout(timer);
      clearTimeout(countTimer);
    };
  });

  const field = (id: string) =>
    root.querySelector<HTMLTextAreaElement>(`textarea[data-item="${id}"]`);

  function run(tr: Transaction | null): boolean {
    if (tr) editor.view.dispatch(tr);
    return !!tr;
  }

  /** Sends the text of a field to the document. At the end of an edit, it trims the text. */
  function commit(id: string, done: boolean): void {
    clearTimeout(timer);
    timer = undefined;
    const input = field(id);
    if (!input || editor.isDestroyed) return;
    const text = done ? input.value.trim() : input.value;
    const join = session?.id === id ? session.tr : undefined;
    const tr = editItem(editor.state, id, text, join);
    if (tr) {
      session = { id, tr: join ?? tr };
      editor.view.dispatch(tr.setMeta('outlineField', true));
    }
    if (done) session = null;
  }

  function typed(id: string): void {
    timer ??= setTimeout(() => commit(id, false), COMMIT_MS);
  }

  /** Focuses a field, after the next change of the list. */
  async function focusField(id: string, at?: [number, number]): Promise<void> {
    await tick();
    const input = field(id);
    if (!input) return;
    input.focus();
    const length = input.value.length;
    input.setSelectionRange(...(at ?? [length, length]));
  }

  /** Runs a command on the focused item. The focus and the caret stay in its field. */
  function keep(id: string, command: () => Transaction | null): void {
    const input = field(id);
    const at: [number, number] | undefined =
      input && input === document.activeElement
        ? [input.selectionStart, input.selectionEnd]
        : undefined;
    if (at) commit(id, false);
    session = null;
    if (run(command())) void focusField(id, at);
  }

  // A view-only essay keeps its items. Collapse still works.
  function add(after: string | null, level: OutlineItem['level']): void {
    if (readOnly) return;
    const tr = addItem(editor.state, after, '', level);
    if (!tr) return;
    editor.view.dispatch(tr);
    void focusField(tr.getMeta('itemId'));
  }

  /** The item moves among the items with the same parent. */
  function move(id: string, step: 1 | -1): void {
    if (readOnly) return;
    const at = items.findIndex((item) => item.id === id);
    let parent = at - 1;
    while (parent >= 0 && items[parent].level >= items[at].level) parent--;
    const index = items
      .slice(parent + 1, at)
      .filter((item) => item.level === items[at].level).length;
    keep(id, () => moveItem(editor.state, id, index + step));
  }

  function shiftLevel(id: string, out: boolean): void {
    if (!readOnly) keep(id, () => (out ? outdentItem : indentItem)(editor.state, id));
  }

  function addBelow(item: OutlineItem): void {
    commit(item.id, true);
    add(item.id, item.level);
  }

  function remove(id: string): void {
    if (readOnly) return;
    const at = rows.findIndex((row) => row.item.id === id);
    const title = rows[at].item.text;
    const next = rows[at - 1]?.item.id;
    session = null;
    clearTimeout(timer);
    timer = undefined;
    if (!run(deleteItem(editor.state, id))) return;
    notice.set(showNotice(0, title || $t('outline.noText')));
    const target = next ?? outlineItems(editor.state.doc)[0]?.id;
    if (target) void focusField(target);
  }

  /** Puts the cursor at the first block of the item, or writes a new one (FR-009, FR-012). */
  function goToText(id: string): void {
    // The essay text is hidden in Rewrite and Reorder.
    editorMode.set('write');
    flushSync();
    const state = editor.state;
    const [first] = linkedBlocks(state.doc, id, false);
    if (first === undefined) {
      if (run(writeFromItem(state, id))) editor.view.focus();
      return;
    }
    state.doc.forEach((node, pos) => {
      if (node.attrs.id !== first) return;
      const at = TextSelection.near(state.doc.resolve(pos + 1));
      editor.view.dispatch(state.tr.setSelection(at).scrollIntoView());
    });
    editor.view.focus();
  }

  function history(command: typeof undo): void {
    command(editor.state, editor.view.dispatch);
    session = null;
  }

  function menuOf(item: OutlineItem): MenuItem[] {
    const block = doc.maybeChild(cursorBlock);
    const hasText = linkedBlocks(doc, item.id, false).length > 0;
    const textActions: MenuItem[] = [
      {
        label: $t(hasText ? 'outline.goToText' : 'outline.write'),
        keys: 'Alt+Enter',
        onselect: () => goToText(item.id),
        disabled: readOnly && !hasText,
      },
      {
        label: $t('outline.link'),
        onselect: () => void run(linkBlock(editor.state, block!.attrs.id, item.id)),
        disabled: readOnly || !block || !isLinkedType(block.type.name),
      },
    ];
    const noteAction: MenuItem = {
      label: $t('note.add'),
      keys: 'Control+Alt+N',
      disabled: readOnly,
      onselect: () => void addNote({ kind: 'item', ref: item.id }),
    };
    // Each entry does the same as its key. The field takes the focus first, as with the key.
    const onField = (action: () => void) => () => {
      field(item.id)?.focus();
      action();
    };
    // A sibling is the nearest item on that side that is not deeper.
    const at = items.findIndex((other) => other.id === item.id);
    let before = at - 1;
    while (before >= 0 && items[before].level > item.level) before--;
    const after = items[subtreeEnd(items, at)];
    const outlineActions: MenuItem[] = [
      {
        label: $t('outline.addBelow'),
        keys: 'Control+Enter',
        disabled: readOnly,
        onselect: () => addBelow(item),
      },
      {
        label: $t('outline.moveUp'),
        keys: 'Alt+Shift+ArrowUp',
        disabled: readOnly || items[before]?.level !== item.level,
        onselect: onField(() => move(item.id, -1)),
      },
      {
        label: $t('outline.moveDown'),
        keys: 'Alt+Shift+ArrowDown',
        disabled: readOnly || after?.level !== item.level,
        onselect: onField(() => move(item.id, 1)),
      },
      {
        label: $t('outline.indent'),
        keys: 'Tab',
        disabled: readOnly || !indentItem(editor.state, item.id),
        onselect: onField(() => shiftLevel(item.id, false)),
      },
      {
        label: $t('outline.outdent'),
        keys: 'Shift+Tab',
        disabled: readOnly || item.level === 1,
        onselect: onField(() => shiftLevel(item.id, true)),
      },
    ];
    return [
      ...(essay ? [] : textActions),
      ...outlineActions,
      ...(item.level !== 1 || readOnly
        ? []
        : COLORS.map((color) => ({
            id: `color-${color}`,
            label: $t(`color.${color ?? 'none'}`),
            section: $t('outline.color'),
            role: 'menuitemradio' as const,
            checked: item.color === color,
            onselect: () => void run(setSectionColor(editor.state, item.id, color)),
          }))),
      ...(essay ? [] : [noteAction]),
      {
        label: $t('outline.delete'),
        keys: 'Control+Shift+Backspace',
        danger: true,
        disabled: readOnly,
        onselect: () => remove(item.id),
      },
    ];
  }

  function leave(target: HTMLElement, back: boolean): void {
    // The browser then moves the focus from this mark out of the list.
    (back ? start : end).focus();
    target.blur();
  }

  function rowKey(event: KeyboardEvent, item: OutlineItem): void {
    const target = event.target as HTMLElement;
    const { ctrlKey: ctrl, shiftKey: shift, altKey: alt } = event;
    // WebKitGTK does not always name Shift+Tab "Tab", so the physical key also counts.
    const key = event.code === 'Tab' ? 'Tab' : event.key;
    if (event.isComposing || event.metaKey) return;
    // The row itself has the focus after Escape.
    if (target.dataset.row === item.id) {
      if (key === 'Enter') {
        event.preventDefault();
        void focusField(item.id);
      } else if (key === 'Tab') {
        (shift ? start : end).focus();
      }
      return;
    }
    if (target.tagName !== 'TEXTAREA') return;
    const { id } = item;
    const plain = !ctrl && !shift && !alt;
    const at = rows.findIndex((row) => row.item.id === id);
    let action: () => void;
    if (!essay && isModAltKey(event, 'n')) {
      action = () => {
        commit(id, true);
        void addNote({ kind: 'item', ref: id });
      };
    } else if (key === 'Enter' && ctrl && !shift && !alt) {
      action = () => addBelow(item);
    } else if (!essay && key === 'Enter' && alt && !ctrl && !shift) {
      action = () => {
        commit(id, true);
        goToText(id);
      };
    } else if (key === 'Enter') {
      action = () => commit(id, true);
    } else if ((key === 'ArrowUp' || key === 'ArrowDown') && plain) {
      const next = rows[at + (key === 'ArrowUp' ? -1 : 1)];
      action = () => next && void focusField(next.item.id);
    } else if ((key === 'ArrowUp' || key === 'ArrowDown') && alt && shift && !ctrl) {
      action = () => move(id, key === 'ArrowUp' ? -1 : 1);
    } else if (key === 'Tab' && !ctrl && !alt) {
      action = () => shiftLevel(id, shift);
    } else if (ctrl && !alt && !shift && (key === '.' || event.code === 'Period')) {
      action = () => keep(id, () => toggleCollapsed(editor.state, id));
    } else if (ctrl && shift && !alt && key === 'Backspace') {
      action = () => remove(id);
    } else if (key === 'Escape' && plain) {
      action = () => {
        commit(id, true);
        target.closest<HTMLElement>('[data-row]')!.focus();
      };
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    action();
  }

  // Undo and redo use the essay history from each place of the tab (research R14).
  function tabKey(event: KeyboardEvent): void {
    if (!event.ctrlKey || event.altKey || event.metaKey || readOnly) return;
    const letter = /^[a-z]$/i.test(event.key)
      ? event.key.toLowerCase()
      : event.code.slice(3).toLowerCase();
    const command =
      letter === 'z' ? (event.shiftKey ? redo : undo) : letter === 'y' ? redo : undefined;
    if (command) {
      event.preventDefault();
      const id = (event.target as HTMLElement).dataset.item;
      if (id) commit(id, false);
      history(command);
    } else if (event.key === 'Enter' && items.length === 0) {
      event.preventDefault();
      add(null, 1);
    }
  }

  // Mod-Shift-O and Mod-Alt-J ask for an item.
  $effect(() => {
    const request = $outlineFocus;
    if (!request) return;
    untrack(() => {
      outlineFocus.set(null);
      void reveal(request.id ?? current ?? outlineItems(editor.state.doc)[0]?.id);
    });
  });

  async function reveal(id: string | undefined): Promise<void> {
    await tick();
    if (!id || !outlineItems(editor.state.doc).some((item) => item.id === id)) {
      const first = outlineItems(editor.state.doc)[0];
      if (first) return void focusField(first.id);
      root.querySelector<HTMLElement>('button')?.focus();
      return;
    }
    // A collapsed parent hides the item.
    const all = outlineItems(editor.state.doc);
    let at = all.findIndex((item) => item.id === id);
    let level = all[at].level;
    while (--at >= 0) {
      if (all[at].level >= level) continue;
      level = all[at].level;
      if (all[at].collapsed) run(toggleCollapsed(editor.state, all[at].id));
    }
    await focusField(id);
  }
</script>

<svelte:window
  onkeydowncapture={dragKey}
  onpointermove={pointermove}
  onpointerup={pointerup}
  onpointercancel={() => (drag = null)}
/>

<div class={['outline-tab', { essay }]} role="presentation" bind:this={root} onkeydown={tabKey}>
  {#if topic}
    <p class="topic" dir={lang === 'ar' ? 'rtl' : 'ltr'} {lang}>
      <BidiText text={topic} {lang} />
    </p>
  {/if}
  <span bind:this={start} tabindex="-1"></span>
  {#if rows.length}
    <ul>
      {#each rows as row (row.item.id)}
        <li>
          <OutlineRow
            id={row.item.id}
            text={row.item.text}
            level={row.item.level}
            number={row.number}
            section={row.section}
            color={row.color}
            {lang}
            collapsed={row.item.collapsed}
            hasChildren={row.hasChildren}
            written={!essay && written.has(row.item.id)}
            noted={!essay && noted.has(row.item.id)}
            current={!essay && current === row.item.id}
            highlighted={!essay && $linkHover === row.item.id}
            {readOnly}
            dragging={dragged.has(row.item.id)}
            drop={dropLine?.id === row.item.id ? dropLine.side : undefined}
            ongrip={(event) => startDrag(event, row.item.id)}
            menu={menuOf(row.item)}
            ontoggle={() => keep(row.item.id, () => toggleCollapsed(editor.state, row.item.id))}
            oninput={() => typed(row.item.id)}
            onblur={() => commit(row.item.id, true)}
            onkeydown={(event) => rowKey(event, row.item)}
          />
        </li>
      {/each}
    </ul>
    {#if !readOnly}
      <div class="add">
        <Button
          aria-keyshortcuts={keysOf('outline.addItem')}
          onclick={() => add(null, 1)}
          {@attach fromAction(tooltip, () => ({
            label: $t('outline.add'),
            keys: keysOf('outline.addItem'),
          }))}
        >
          {$t('outline.add')}
        </Button>
      </div>
    {/if}
    <p class="count">
      {count === 1 ? $t('outline.countOne') : $t('outline.count', { count })}
    </p>
  {:else}
    <EmptyState
      icon="outline"
      title={$t('empty.outline.title')}
      reason={$t('empty.outline.reason')}
      action={readOnly
        ? undefined
        : {
            label: $t('empty.outline.action'),
            shortcut: 'outline.addItem',
            onclick: () => add(null, 1),
          }}
    />
  {/if}
  <span bind:this={end} tabindex="-1"></span>
  <Toast store={notice} message="outline.deleted" onundo={() => history(undo)} />
</div>

<style>
  .outline-tab {
    display: flex;
    flex: 1;
    flex-direction: column;
    overflow-y: auto;
    min-block-size: 0;
    padding-block-end: var(--space-2);
    padding-inline: var(--space-2);
  }

  .topic {
    margin-block: 0 var(--space-2);
    margin-inline: 0;
    padding-inline: var(--space-2);
    color: var(--color-text-muted);
    font-family: var(--font-text);
    text-align: start;
    overflow-wrap: anywhere;
    unicode-bidi: isolate;
  }

  /* The width of the essay column. The view around it scrolls. */
  .essay {
    box-sizing: border-box;
    flex: none;
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    overflow: visible;
    padding-inline: var(--column-padding);
  }

  /* The topic looks as in the essay header. */
  .essay .topic {
    padding-inline: 0;
    font-size: var(--text-body);
    line-height: var(--line-body);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .add {
    margin-block-start: var(--space-2);
    padding-inline: var(--space-2);
  }

  .count {
    margin-block: var(--space-2) 0;
    padding-inline: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }
</style>
