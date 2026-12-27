<script lang="ts">
  import type { Editor, JSONContent } from '@tiptap/core';
  import { onMount } from 'svelte';
  import type { EssayVersion } from '../api/history';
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
    version,
    active = true,
    onupdate,
    oneditor,
  }: {
    content?: JSONContent;
    essayId?: number;
    lang: EssayLang;
    readOnly?: boolean;
    /** Rewrite and Reorder show it at their top. */
    topic?: string;
    /** Shows this version, view-only, in place of `content`. */
    version?: EssayVersion;
    /** False while the pane shows a different editor. */
    active?: boolean;
    onupdate?: (editor: Editor) => void;
    oneditor?: (editor: Editor) => void;
  } = $props();

  let element: HTMLDivElement;
  let editor = $state.raw<Editor>();
  /** Rewrite or Reorder shows in place of the essay text. */
  const mode = $derived(editor && active ? $editorMode : 'write');
  const viewOnly = $derived(readOnly || !!version);
  const shownLang = $derived(version?.lang ?? lang);

  onMount(() => {
    const created = createEditor({
      element,
      content: version ? (JSON.parse(version.docJson) as JSONContent) : content,
      essayId,
      lang: shownLang,
      readOnly: viewOnly,
      onUpdate: (changed) => onupdate?.(changed),
    });
    editor = created;
    oneditor?.(created);
    return () => created.destroy();
  });

  $effect(() => {
    if (editor) setEssayLang(editor, shownLang);
  });

  $effect(() => {
    if (editor) setEditable(editor, !viewOnly);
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
    const targets = version
      ? version.notes.map((note) => ({ kind: note.targetKind, ref: note.targetRef }))
      : ($notes ?? []).map((note) => note.target);
    const refs = targets.flatMap((target) => (target.kind === 'sentence' ? [target.ref!] : []));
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
<div class="essay-editor" data-tour="editor" hidden={mode !== 'write' || $essayHidden} bind:this={element}></div>
{#if mode === 'rewrite'}
  <RewriteMode editor={editor!} {topic} lang={shownLang} />
{:else if mode === 'reorder'}
  <ReorderMode editor={editor!} {topic} lang={shownLang} />
{/if}
