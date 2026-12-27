<!--
  The set-aside material of the essay, newest first (specs/002-method-tools/contracts/screens.md
  "Set aside tab", FR-036, FR-037).
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { redo, undo } from '@tiptap/pm/history';
  import { onMount, tick, untrack } from 'svelte';
  import type { EssayVersion } from '../../api/history';
  import { t } from '../../i18n';
  import { deleteSetAside, putBack } from '../../method/commands';
  import { outlineItems, setAsideEntries, setAsideText } from '../../method/query';
  import { isolate } from '../../text/isolate';
  import type { EssayLang } from '../../text/bidi';
  import { setAsideFocus } from '../../stores/ui';
  import { rowDate } from '../../ui/rowDate';
  import BidiText from '../BidiText.svelte';
  import ConfirmDialog from '../ConfirmDialog.svelte';
  import EmptyState from '../EmptyState.svelte';
  import SetAsideRow from './SetAsideRow.svelte';

  interface Props {
    editor: Editor;
    lang: EssayLang;
    /** The editor holds this version. Each entry then shows its whole text, to copy. */
    version?: EssayVersion;
  }

  let { editor, lang, version }: Props = $props();

  /** The length of the material that the delete dialog shows. */
  const NAMED = 80;

  const first = untrack(() => editor);
  let root: HTMLElement;
  let doc = $state.raw(first.state.doc);
  let readOnly = $state(!first.isEditable);
  let selected = $state<string | null>(null);
  /** The entry that the delete dialog asks about. */
  let doomed = $state<string | null>(null);

  const entries = $derived(setAsideEntries(doc));
  const items = $derived(new Map(outlineItems(doc).map((item) => [item.id, item.text])));

  onMount(() => {
    const changed = () => {
      doc = editor.state.doc;
      readOnly = !editor.isEditable;
    };
    editor.on('transaction', changed);
    return () => {
      editor.off('transaction', changed);
    };
  });

  function originLabel(id: string | null): string | null {
    const text = items.get(id ?? '');
    return text === undefined ? null : text || $t('outline.noText');
  }

  function named(id: string): string {
    const text = [...setAsideText(entries.find((entry) => entry.id === id)!)];
    return text.length > NAMED ? `${text.slice(0, NAMED).join('')}…` : text.join('');
  }

  /** After a row goes away, the next row takes the focus, else the essay text. */
  async function focusNear(at: number): Promise<void> {
    await tick();
    const rows = root.querySelectorAll<HTMLElement>('.set-aside-row .row-main');
    if (rows.length) rows[Math.min(at, rows.length - 1)].focus();
    else editor.view.focus();
  }

  async function apply(id: string, where: 'origin' | 'cursor' | 'delete'): Promise<void> {
    const at = entries.findIndex((entry) => entry.id === id);
    const tr =
      where === 'delete' ? deleteSetAside(editor.state, id) : putBack(editor.state, id, where);
    if (!tr) return;
    editor.view.dispatch(tr);
    await focusNear(at);
  }

  // A search result asks for one entry.
  $effect(() => {
    const request = $setAsideFocus;
    if (!request) return;
    untrack(() => {
      setAsideFocus.set(null);
      void reveal(request.id);
    });
  });

  async function reveal(id: string): Promise<void> {
    await tick();
    selected = id;
    const at = entries.findIndex((entry) => entry.id === id);
    const row = root.querySelectorAll<HTMLElement>('.set-aside-row .row-main')[at];
    row?.focus();
    row?.scrollIntoView?.({ block: 'nearest' });
  }

  // Undo and redo use the essay history from each place of the tab (research R14).
  function keydown(event: KeyboardEvent): void {
    if (!event.ctrlKey || event.altKey || event.metaKey || readOnly) return;
    const letter = /^[a-z]$/i.test(event.key)
      ? event.key.toLowerCase()
      : event.code.slice(3).toLowerCase();
    const command =
      letter === 'z' ? (event.shiftKey ? redo : undo) : letter === 'y' ? redo : undefined;
    if (!command) return;
    event.preventDefault();
    command(editor.state, editor.view.dispatch);
  }
</script>

<!-- The keys come from the controls inside. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="set-aside-tab list-pane" bind:this={root} onkeydown={keydown}>
  {#if !entries.length}
    <EmptyState
      icon="set-aside"
      title={$t('empty.setAside.title')}
      reason={$t('empty.setAside.reason')}
    />
  {:else if version}
    <ul>
      {#each entries as entry (entry.id)}
        <li class="copy">
          <div class="copy-text" dir={lang === 'ar' ? 'rtl' : 'ltr'} {lang}>
            <BidiText text={setAsideText(entry)} {lang} />
          </div>
          <div class="copy-meta">
            <bdi>{rowDate(entry.savedAt, Date.now(), $t('list.yesterday'))}</bdi>
            {#if originLabel(entry.origin.outlineItem) !== null}
              <BidiText text={originLabel(entry.origin.outlineItem)!} {lang} />
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {:else}
    <ul>
      {#each entries as entry (entry.id)}
        <li>
          <SetAsideRow
            excerpt={setAsideText(entry)}
            {lang}
            date={rowDate(entry.savedAt, Date.now(), $t('list.yesterday'))}
            origin={originLabel(entry.origin.outlineItem)}
            selected={selected === entry.id}
            {readOnly}
            onselect={() => (selected = entry.id)}
            onputback={(where) => apply(entry.id, where)}
            ondelete={() => (doomed = entry.id)}
          />
        </li>
      {/each}
    </ul>
  {/if}
</div>

{#if doomed !== null}
  <ConfirmDialog
    title={$t('setAside.delete.title')}
    message={$t('setAside.delete.message', { text: isolate(named(doomed)) })}
    confirmLabel={$t('setAside.delete')}
    cancelLabel={$t('dialog.cancel')}
    oncancel={() => (doomed = null)}
    onconfirm={() => {
      const id = doomed!;
      doomed = null;
      void apply(id, 'delete');
    }}
  />
{/if}

<style>
  .set-aside-tab {
    display: flex;
    flex: 1;
    flex-direction: column;
    overflow-y: auto;
    min-block-size: 0;
    padding-block: var(--space-2);
    padding-inline: var(--space-2);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .copy {
    padding-block: var(--space-2);
    padding-inline: var(--space-2);
  }

  .copy-text {
    font-family: var(--font-text);
    text-align: start;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    unicode-bidi: isolate;
    -webkit-user-select: text;
    user-select: text;
  }

  .copy-meta {
    display: flex;
    gap: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }
</style>
