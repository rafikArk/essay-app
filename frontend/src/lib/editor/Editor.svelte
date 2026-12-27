<script lang="ts">
  import type { Editor, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
  import ReorderMode from '../components/method/ReorderMode.svelte';
  import RewriteMode from '../components/method/RewriteMode.svelte';
  import { t } from '../i18n';
  import { notes } from '../stores/notes';
  import { editorMode, essayHidden } from '../stores/ui';
  import '../styles/editor.css';
  import type { EssayLang } from '../text/bidi';
  import { createEditor, setEditable, setEssayLang } from './createEditor';
  import { setNoteMarkers } from './extensions/note-marker';
  import { setTrialLabel } from './extensions/trial-label';
  import { guide } from '../stores/guide';

  // To show another essay, create a new component. Then the undo history starts empty.
  let {
    content,
    essayId,
    lang,
    readOnly = false,
    topic = '',
    onupdate,
    oneditor,
  }: {
    content?: JSONContent;
    essayId?: number;
    lang: EssayLang;
    readOnly?: boolean;
    /** Rewrite and Reorder show it at their top. */
    topic?: string;
    onupdate?: (editor: Editor) => void;
    oneditor?: (editor: Editor) => void;
  } = $props();

  let element: HTMLDivElement;
  let editor = $state.raw<Editor>();
  /** Rewrite or Reorder shows in place of the essay text. */
  const mode = $derived(editor ? $editorMode : 'write');

  onMount(() => {
    const created = createEditor({
      element,
      content,
      essayId,
      lang,
      readOnly,
      onUpdate: (changed) => onupdate?.(changed),
    });
    editor = created;
    oneditor?.(created);
    return () => created.destroy();
  });

  $effect(() => {
    if (editor) setEssayLang(editor, lang);
  });

  $effect(() => {
    if (editor) setEditable(editor, !readOnly);
  });

  // The essay text box needs a name for assistive tools (FR-042).
  $effect(() => {
    if (!editor) return;
    const box = editor.view.dom;
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-multiline', 'true');
    box.setAttribute('aria-label', $t('essay.label'));
  });

  $effect(() => {
    if (!editor) return;
    const refs = ($notes ?? []).flatMap((note) =>
      note.target.kind === 'sentence' ? [note.target.ref!] : [],
    );
    setNoteMarkers(editor, refs, $t('note.has'));
  });

  // The copy of a paragraph trial has the label "Trial" (006 FR-032).
  $effect(() => {
    if (!editor) return;
    const trial = $guide?.enabled && $guide.trial?.kind === 'paragraph' ? $guide.trial : null;
    setTrialLabel(editor, trial, $t('guide.trial.label'));
  });
</script>

<!-- The essay editor stays while a mode shows, because the mode changes its document. -->
<div class="essay-editor" hidden={mode !== 'write' || $essayHidden} bind:this={element}></div>
{#if mode === 'rewrite'}
  <RewriteMode editor={editor!} {topic} {lang} />
{:else if mode === 'reorder'}
  <ReorderMode editor={editor!} {topic} {lang} />
{/if}
