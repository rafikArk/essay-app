<script lang="ts">
  import type { Editor, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
  import '../styles/editor.css';
  import type { EssayLang } from '../text/bidi';
  import { createEditor, setEditable, setEssayLang } from './createEditor';

  // To show another essay, create a new component. Then the undo history starts empty.
  let {
    content,
    essayId,
    lang,
    readOnly = false,
    onupdate,
    oneditor,
  }: {
    content?: JSONContent;
    essayId?: number;
    lang: EssayLang;
    readOnly?: boolean;
    onupdate?: (editor: Editor) => void;
    oneditor?: (editor: Editor) => void;
  } = $props();

  let element: HTMLDivElement;
  let editor = $state.raw<Editor>();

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

<div class="essay-editor" bind:this={element}></div>
