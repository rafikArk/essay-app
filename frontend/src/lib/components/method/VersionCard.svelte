<!--
  One version of a sentence (specs/002-method-tools/contracts/screens.md "Rewrite mode"). The
  parent owns the commands.
-->
<script lang="ts">
  import type { Editor, JSONContent } from '@tiptap/core';
  import { onMount, untrack } from 'svelte';
  import { contentOf, createVersionEditor, setVersionContent } from '../../editor/createVersionEditor';
  import { setEditable } from '../../editor/createEditor';
  import { applyLink, LINK_REQUEST } from '../../editor/linkPolicy';
  import { t } from '../../i18n';
  import { keysOf } from '../../shortcuts';
  import '../../styles/editor.css';
  import type { EssayLang } from '../../text/bidi';
  import Button from '../Button.svelte';
  import UiIcon from '../icons/UiIcon.svelte';
  import LinkDialog from '../LinkDialog.svelte';
  import Menu from '../Menu.svelte';

  interface Props {
    /** The place of the version in the list, from 1. */
    number: number;
    content: JSONContent[];
    /** The field takes `content` again only when this value changes. */
    revision?: number;
    lang: EssayLang;
    chosen?: boolean;
    readOnly?: boolean;
    footnotesBefore?: number;
    onedit?: (content: JSONContent[]) => void;
    onhistory?: (redo: boolean) => void;
    onfocus?: () => void;
    onblur?: () => void;
    onchoose?: () => void;
    ondelete?: () => void;
  }

  let {
    number,
    content,
    revision = 0,
    lang,
    chosen = false,
    readOnly = false,
    footnotesBefore = 0,
    onedit,
    onhistory,
    onfocus,
    onblur,
    onchoose,
    ondelete,
  }: Props = $props();

  let element: HTMLDivElement;
  let editor = $state.raw<Editor>();

  const empty = $derived(!content.some((node) => node.text?.trim()));

  /** The target that the link dialog shows. Null while the dialog is closed. */
  let linkHref = $state<string | null>(null);

  export function focus(at: 'start' | 'end' = 'end'): void {
    editor?.commands.focus(at);
  }

  /** True when the cursor is on the first line (`up`) or on the last line (`down`). */
  export const atEdge = (way: 'up' | 'down'): boolean =>
    editor?.view.endOfTextblock(way) ?? false;

  onMount(() => {
    const created = createVersionEditor({
      element,
      content: untrack(() => content),
      lang: untrack(() => lang),
      readOnly: untrack(() => readOnly),
      label: $t('rewrite.version', { number }),
      footnotesBefore: () => untrack(() => footnotesBefore),
      onUpdate: (changed) => onedit?.(changed),
      onHistory: (redo) => onhistory?.(redo),
    });
    editor = created;
    // Mod-K asks for the dialog. The toolbar is not there in Rewrite.
    created.view.dom.addEventListener(LINK_REQUEST, () => {
      if (created.isEditable) linkHref = created.getAttributes('link').href ?? '';
    });
    return () => created.destroy();
  });

  $effect(() => {
    revision;
    if (!editor) return;
    const next = untrack(() => content);
    if (JSON.stringify(next) !== JSON.stringify(contentOf(editor))) setVersionContent(editor, next);
  });

  $effect(() => {
    if (editor) setEditable(editor, !readOnly);
  });
</script>

<div class={['version-card', { chosen }]} role="listitem">
  <div class="text" bind:this={element} onfocusin={onfocus} onfocusout={onblur}></div>
  <div class="actions">
    {#if chosen}
      <span class="in-essay"><UiIcon name="check" />{$t('rewrite.inEssay')}</span>
    {:else if !readOnly}
      <Button variant="secondary" disabled={empty} onclick={onchoose}>
        {$t('rewrite.choose')}
      </Button>
    {/if}
    <Menu
      label={$t('rewrite.more', { number })}
      items={[
        {
          label: $t('rewrite.delete'),
          keys: keysOf('rewrite.delete'),
          onselect: () => ondelete?.(),
          disabled: readOnly || chosen,
        },
      ]}
    />
  </div>
  {#if linkHref !== null && editor}
    <LinkDialog
      href={linkHref}
      onsave={(address) => applyLink(editor!, address)}
      onclose={() => {
        linkHref = null;
        editor?.commands.focus();
      }}
    />
  {/if}
</div>

<style>
  .version-card {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    min-block-size: var(--size-row);
    padding-block: var(--space-2);
    padding-inline: var(--space-2);
    border-radius: var(--radius-medium);
  }

  .version-card:hover {
    background: var(--color-fill-hover);
  }

  .version-card:active {
    background: var(--color-fill-pressed);
  }

  .version-card.chosen {
    background: var(--color-selected-inactive);
  }

  .version-card:focus-within {
    background: var(--color-selected);
  }

  .text {
    flex: 1;
    min-inline-size: 0;
  }

  .actions {
    display: flex;
    flex: none;
    gap: var(--space-2);
    align-items: center;
  }

  .in-essay {
    display: inline-flex;
    gap: var(--space-1);
    align-items: center;
    color: var(--color-text-muted);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }
</style>
