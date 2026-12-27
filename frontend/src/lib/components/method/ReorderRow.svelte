<!--
  One row of Reorder (specs/002-method-tools/contracts/screens.md "Reorder mode"). The grip
  drags the row. The keys of the mode move it without a pointer.
-->
<script lang="ts">
  import { t } from '../../i18n';
  import type { EssayLang } from '../../text/bidi';
  import UiIcon from '../icons/UiIcon.svelte';
  import '../listRow.css';

  interface Props {
    /** Plain text of the sentence, the paragraph, or the item. */
    text: string;
    lang: EssayLang;
    /** The text of the linked outline item, in the essay language. */
    label?: string;
    /** More facts about the row, in the interface language. */
    meta?: string;
    /** Shows the note marker. */
    noted?: boolean;
    /** Keeps the text on one line. */
    oneLine?: boolean;
    selected?: boolean;
    dragging?: boolean;
    /** The side of the row that has the drop line. */
    drop?: 'before' | 'after';
    readOnly?: boolean;
    onselect?: () => void;
    ongrip?: (event: PointerEvent) => void;
  }

  let {
    text,
    lang,
    label,
    meta,
    noted = false,
    oneLine = false,
    selected = false,
    dragging = false,
    drop,
    readOnly = false,
    onselect,
    ongrip,
  }: Props = $props();

  const dir = $derived(lang === 'ar' ? 'rtl' : 'ltr');
</script>

<div class={['list-row', 'reorder-row', drop, { dragging }]} role="listitem">
  <!-- The grip is for a pointer only. The keys of the mode do the same move. -->
  <span class="grip" aria-hidden="true" onpointerdown={readOnly ? undefined : ongrip}>
    {#if !readOnly}<UiIcon name="grip" />{/if}
  </span>
  <button
    type="button"
    class="row-main"
    aria-current={selected ? 'true' : undefined}
    tabindex={selected ? 0 : -1}
    onclick={onselect}
  >
    <span class="content">
      <span class={['text', { 'one-line': oneLine }]} {dir} {lang}>{text}</span>
      {#if label}<span class="label" {dir} {lang}>{label}</span>{/if}
      {#if meta}<span class="meta">{meta}</span>{/if}
    </span>
    {#if noted}
      <span class="note"><UiIcon name="note" /><span class="hidden">{$t('reorder.hasNotes')}</span></span>
    {/if}
  </button>
</div>

<style>
  .grip {
    display: inline-flex;
    flex: none;
    align-items: center;
    align-self: stretch;
    justify-content: center;
    inline-size: var(--size-target-min);
    color: var(--color-text-muted);
    cursor: grab;
    touch-action: none;
    user-select: none;
  }

  .dragging {
    opacity: 0.5;
  }

  .dragging .grip {
    cursor: grabbing;
  }

  /* The drop line shows the target of a drag. */
  .before::after,
  .after::after {
    content: '';
    position: absolute;
    inset-inline: 0;
    block-size: var(--focus-ring-width);
    background: var(--color-accent);
  }

  .before::after {
    inset-block-start: calc(var(--focus-ring-width) / -2);
  }

  .after::after {
    inset-block-end: calc(var(--focus-ring-width) / -2);
  }

  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
  }

  .text,
  .label {
    text-align: start;
    unicode-bidi: isolate;
    overflow-wrap: anywhere;
  }

  .text {
    font-family: var(--font-text);
    font-size: var(--text-body);
    line-height: var(--line-body);
  }

  .one-line {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .label,
  .meta {
    color: var(--color-text-muted);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .note {
    display: inline-flex;
    flex: none;
    color: var(--color-text-muted);
  }

  .hidden {
    position: absolute;
    overflow: hidden;
    inline-size: 1px;
    clip-path: inset(100%);
  }
</style>
