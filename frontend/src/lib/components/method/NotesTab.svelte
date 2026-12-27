<!--
  The notes of the essay in groups by target (specs/002-method-tools/contracts/screens.md
  "Notes tab"). A missing target shows under the essay (FR-034).
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { onMount, tick, untrack } from 'svelte';
  import type { Note } from '../../api';
  import type { EssayVersion } from '../../api/history';
  import { t } from '../../i18n';
  import { effectiveTarget, noteRefs, sentencePlaces } from '../../method/noteRefs';
  import { outlineItems } from '../../method/query';
  import { createNote, deleteNote, notes, notesReadOnly } from '../../stores/notes';
  import { previewNotes } from '../../stores/preview';
  import { noteFocus } from '../../stores/ui';
  import type { EssayLang } from '../../text/bidi';
  import BidiText from '../BidiText.svelte';
  import Button from '../Button.svelte';
  import ConfirmDialog from '../ConfirmDialog.svelte';
  import EmptyState from '../EmptyState.svelte';
  import NoteEditor from './NoteEditor.svelte';
  import NoteRow from './NoteRow.svelte';

  interface Props {
    editor: Editor;
    lang: EssayLang;
    /** Shows the notes of this version, view-only, in place of the essay notes. */
    version?: EssayVersion;
  }

  let { editor, lang, version }: Props = $props();

  const shown = $derived(version ? previewNotes(version) : $notes);
  const readOnly = $derived(!!version || $notesReadOnly);

  interface Group {
    key: string;
    name: string;
    /** The name is essay text. */
    essayText?: boolean;
    notes: Note[];
  }

  let root: HTMLElement;
  let doc = $state.raw(untrack(() => editor.state.doc));
  let open = $state<number | null>(null);
  /** The note that the delete dialog asks about. */
  let doomed = $state<number | null>(null);

  const groups = $derived.by((): Group[] => {
    const list = shown ?? [];
    const refs = noteRefs(doc);
    const essay: Note[] = [];
    const items = new Map<string, Note[]>();
    const sentences = new Map<string, Note[]>();
    for (const note of list) {
      const target = effectiveTarget(note.target, refs);
      if (target.kind === 'essay') {
        essay.push(note);
        continue;
      }
      const into = target.kind === 'item' ? items : sentences;
      into.set(target.ref!, [...(into.get(target.ref!) ?? []), note]);
    }
    const places = sentencePlaces(doc, lang, new Set(sentences.keys()));
    const aside = [...sentences].flatMap(([id, found]) => (places.has(id) ? [] : found));
    return [
      { key: 'essay', name: $t('note.group.essay'), notes: essay },
      ...outlineItems(doc).map((item) => ({
        key: item.id,
        name: item.text || $t('outline.noText'),
        essayText: !!item.text,
        notes: items.get(item.id) ?? [],
      })),
      ...[...places].map(([id, place]) => ({
        key: id,
        name: place.text,
        essayText: true,
        notes: sentences.get(id)!,
      })),
      { key: 'setAside', name: $t('note.group.setAside'), notes: aside },
    ].filter((group) => group.notes.length);
  });

  onMount(() => {
    const changed = () => (doc = editor.state.doc);
    editor.on('transaction', changed);
    return () => {
      editor.off('transaction', changed);
    };
  });

  const rowOf = (id: number) => root.querySelector<HTMLElement>(`[data-note="${id}"] .row-main`);

  function toggle(id: number): void {
    open = open === id ? null : id;
  }

  async function close(id: number): Promise<void> {
    open = null;
    await tick();
    rowOf(id)?.focus();
  }

  async function add(): Promise<void> {
    const note = await createNote({ kind: 'essay', ref: null });
    if (note) open = note.id;
  }

  async function remove(id: number): Promise<void> {
    const ids = groups.flatMap((group) => group.notes.map((note) => note.id));
    const at = ids.indexOf(id);
    if (open === id) open = null;
    await deleteNote(id);
    await tick();
    const next = ids.filter((other) => other !== id)[Math.min(at, ids.length - 2)];
    if (next !== undefined) rowOf(next)?.focus();
    else root.querySelector<HTMLElement>('button')?.focus();
  }

  function ask(note: Note): void {
    if (readOnly) return;
    if (note.excerpt.trim()) doomed = note.id;
    else void remove(note.id);
  }

  // A marker and the add commands ask for a note. The request waits for the load.
  $effect(() => {
    const request = $noteFocus;
    if (!request || !shown) return;
    untrack(() => {
      noteFocus.set(null);
      void reveal(request);
    });
  });

  async function reveal(request: NonNullable<typeof $noteFocus>): Promise<void> {
    if ('note' in request) {
      // The editor takes the focus when it opens. An open one opens again.
      open = null;
      await tick();
      open = request.note;
      await tick();
      rowOf(request.note)?.scrollIntoView?.({ block: 'nearest' });
      return;
    }
    await tick();
    const target = effectiveTarget({ kind: 'sentence', ref: request.sentence }, noteRefs(doc));
    const row = root.querySelector<HTMLElement>(`[data-group="${target.ref}"] .row-main`);
    row?.focus();
    row?.scrollIntoView?.({ block: 'nearest' });
  }
</script>

<div class="notes-tab list-pane" bind:this={root}>
  {#if shown && !groups.length}
    <EmptyState
      icon="note"
      title={$t('empty.notes.title')}
      reason={$t('empty.notes.reason')}
      action={readOnly ? undefined : { label: $t('empty.notes.action'), onclick: add }}
    />
  {:else if shown}
    {#if !readOnly}
      <div class="add">
        <Button onclick={add}>{$t('empty.notes.action')}</Button>
      </div>
    {/if}
    {#each groups as group (group.key)}
      <section class="note-group" data-group={group.key}>
        <h3>
          {#if group.essayText}
            <span class="essay-text" dir={lang === 'ar' ? 'rtl' : 'ltr'} {lang}>
              <BidiText text={group.name} {lang} />
            </span>
          {:else}
            {group.name}
          {/if}
        </h3>
        <ul>
          {#each group.notes as note (note.id)}
            <li data-note={note.id}>
              <NoteRow
                excerpt={note.excerpt}
                {lang}
                open={open === note.id}
                {readOnly}
                onopen={() => toggle(note.id)}
                ondelete={() => ask(note)}
              />
              {#if open === note.id}
                <NoteEditor
                  id={note.id}
                  docJson={note.docJson}
                  {lang}
                  {readOnly}
                  autofocus
                  onclose={() => close(note.id)}
                />
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  {/if}
</div>

{#if doomed !== null}
  <ConfirmDialog
    title={$t('note.delete.title')}
    message={$t('note.delete.message')}
    confirmLabel={$t('note.delete')}
    cancelLabel={$t('dialog.cancel')}
    oncancel={() => (doomed = null)}
    onconfirm={() => {
      const id = doomed!;
      doomed = null;
      void remove(id);
    }}
  />
{/if}

<style>
  .notes-tab {
    display: flex;
    flex: 1;
    flex-direction: column;
    overflow-y: auto;
    min-block-size: 0;
    padding-block-end: var(--space-2);
    padding-inline: var(--space-2);
  }

  .add {
    display: flex;
    justify-content: flex-start;
    margin-block-end: var(--space-1);
  }

  h3 {
    overflow: hidden;
    margin-block: var(--space-2) var(--space-1);
    padding-inline: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* The span cuts its own text, so the ellipsis is at the end of the essay text. */
  .essay-text {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-family: var(--font-text);
    unicode-bidi: isolate;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
