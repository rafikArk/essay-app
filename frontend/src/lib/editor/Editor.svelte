<script lang="ts">
  import type { Editor, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
  import ReorderMode from '../components/method/ReorderMode.svelte';
  import RewriteMode from '../components/method/RewriteMode.svelte';
  import { editorMode } from '../stores/ui';
  import '../styles/editor.css';
  import type { EssayLang } from '../text/bidi';
  import { createEditor, setEditable, setEssayLang } from './createEditor';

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
</script>

<!-- The essay editor stays while a mode shows, because the mode changes its document. -->
<div class="essay-editor" hidden={mode !== 'write'} bind:this={element}></div>
{#if mode === 'rewrite'}
  <RewriteMode editor={editor!} {topic} {lang} />
{:else if mode === 'reorder'}
  <ReorderMode editor={editor!} {topic} {lang} />
{/if}
