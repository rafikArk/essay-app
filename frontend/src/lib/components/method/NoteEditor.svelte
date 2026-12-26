<!--
  The editor of one note (FR-032). The essay gives its direction and its spell check. The
  document loads one time, and each change goes to the notes store.
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { onMount, untrack } from 'svelte';
  import { setEditable, setEssayLang } from '../../editor/createEditor';
  import { createNoteEditor } from '../../editor/noteSchema';
  import { t } from '../../i18n';
  import { editNote } from '../../stores/notes';
  import type { EssayLang } from '../../text/bidi';

  interface Props {
    id: number;
    docJson: string;
    lang: EssayLang;
    readOnly?: boolean;
    /** The writer opened the note, so it takes the focus. */
    autofocus?: boolean;
    /** Escape. */
    onclose?: () => void;
  }

  let { id, docJson, lang, readOnly = false, autofocus = false, onclose }: Props = $props();

  let element: HTMLDivElement;
  let editor = $state.raw<Editor>();

  onMount(() => {
    const created = createNoteEditor({
      element,
      content: untrack(() => JSON.parse(docJson)),
      lang: untrack(() => lang),
      readOnly: untrack(() => readOnly),
      label: $t('note.field'),
      onUpdate: (changed) => editNote(id, JSON.stringify(changed.getJSON()), changed.getText()),
    });
    editor = created;
    if (untrack(() => autofocus)) {
      created.commands.setTextSelection(created.state.doc.content.size);
      created.view.focus();
    }
    return () => created.destroy();
  });

  $effect(() => {
    if (editor) setEssayLang(editor, lang);
  });

  $effect(() => {
    if (editor) setEditable(editor, !readOnly);
  });

  function keydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    onclose?.();
  }
</script>

<!-- The keys come from the editor inside. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="note-editor" bind:this={element} onkeydowncapture={keydown}></div>

<style>
  .note-editor {
    margin-block: var(--space-1) var(--space-2);
    border: 1px solid var(--color-separator);
    border-radius: var(--radius-medium);
    background: var(--color-surface-page);
  }

  .note-editor > :global(.ProseMirror) {
    min-block-size: calc(var(--line-body) * 3);
    padding: var(--space-2);
    font-family: var(--font-text);
    /* Each block aligns by its own direction, not by the interface direction. */
    text-align: start;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  /* The editor is inside the list of the pane, which would give a circle. */
  .note-editor :global(.ProseMirror > ul:not([data-type])) {
    list-style-type: disc;
  }

  /* The note has a smaller line than the essay, so the box centers on its own line. */
  .note-editor :global(ul[data-type='taskList'] li > label) {
    margin-block-start: calc((var(--line-ui) - var(--size-target-min)) / 2);
  }

  .note-editor > :global(.ProseMirror > :first-child) {
    margin-block-start: 0;
  }

  .note-editor > :global(.ProseMirror > :last-child) {
    margin-block-end: 0;
  }
</style>
