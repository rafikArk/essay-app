<script lang="ts">
  import type { Editor, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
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
    /** Rewrite shows it at its top. */
    topic?: string;
    onupdate?: (editor: Editor) => void;
    oneditor?: (editor: Editor) => void;
  } = $props();

  let element: HTMLDivElement;
  let editor = $state.raw<Editor>();
  const rewriting = $derived($editorMode === 'rewrite' && !!editor);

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

<!-- The essay editor stays while Rewrite shows, because Rewrite changes its document. -->
<div class="essay-editor" hidden={rewriting} bind:this={element}></div>
{#if rewriting}
  <RewriteMode editor={editor!} {topic} {lang} />
{/if}
