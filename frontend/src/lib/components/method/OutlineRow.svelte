<!--
  One item of the outline (specs/002-method-tools/contracts/screens.md "Outline tab"). The parent
  owns the keys and the commands.
-->
<script lang="ts">
  import { t } from '../../i18n';
  import type { SectionColor } from '../../method/types';
  import type { EssayLang } from '../../text/bidi';
  import UiIcon from '../icons/UiIcon.svelte';
  import IconButton from '../IconButton.svelte';
  import Menu, { type MenuItem } from '../Menu.svelte';

  interface Props {
    id: string;
    text: string;
    level: 1 | 2 | 3;
    /** The place of the item in the outline, from 1. */
    number: number;
    /** The number of the section, from 1. */
    section: number;
    /** The color of the section. The sub-items have it too. */
    color: SectionColor | null;
    lang: EssayLang;
    collapsed?: boolean;
    hasChildren?: boolean;
    written?: boolean;
    /** The item has notes. */
    noted?: boolean;
    /** The item of the block at the cursor. */
    current?: boolean;
    /** The pointer or the focus is on a link bar of the item. */
    highlighted?: boolean;
    readOnly?: boolean;
    /** The item moves with a drag. */
    dragging?: boolean;
    /** The side of the row that has the drop line. */
    drop?: 'before' | 'after';
    menu?: MenuItem[];
    ongrip?: (event: PointerEvent) => void;
    ontoggle?: () => void;
    oninput?: () => void;
    onblur?: () => void;
    onkeydown?: (event: KeyboardEvent) => void;
  }

  let {
    id,
    text,
    level,
    number,
    section,
    color,
    lang,
    collapsed = false,
    hasChildren = false,
    written = false,
    noted = false,
    current = false,
    highlighted = false,
    readOnly = false,
    dragging = false,
    drop,
    menu = [],
    ongrip,
    ontoggle,
    oninput,
    onblur,
    onkeydown,
  }: Props = $props();

  const dir = $derived(lang === 'ar' ? 'rtl' : 'ltr');
  // The field owns its text while the writer types. This copy gives the field its height.
  let shown = $derived(text);

  const name = $derived(
    color
      ? $t('outline.sectionColor', { number: section, color: $t(`color.${color}`) })
      : $t('outline.section', { number: section }),
  );
</script>

<!-- The keys come from the controls inside. -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  class={['outline-row', drop, { highlighted, dragging }]}
  role="group"
  aria-label={name}
  aria-current={current || undefined}
  tabindex="-1"
  data-row={id}
  style:--row-color={color ? `var(--color-group-${color})` : 'transparent'}
  style:--row-level={level - 1}
  {onkeydown}
>
  <span class="bar"></span>
  <!-- The grip is for a pointer only. Alt+Shift+Arrow does the same move. -->
  {#if !readOnly}
    <span class="grip" aria-hidden="true" onpointerdown={ongrip}><UiIcon name="grip" /></span>
  {/if}
  {#if hasChildren}
    <button
      type="button"
      class="disclosure"
      aria-label={collapsed ? $t('outline.expand') : $t('outline.collapse')}
      aria-expanded={!collapsed}
      disabled={readOnly}
      onclick={ontoggle}
    >
      <UiIcon name={collapsed ? 'chevron-end' : 'chevron-down'} />
    </button>
  {:else}
    <span class="disclosure"></span>
  {/if}
  <div class="grow" data-value={shown} {dir} {lang}>
    <textarea
      data-item={id}
      rows="1"
      {dir}
      {lang}
      maxlength="1000"
      spellcheck="true"
      readonly={readOnly}
      aria-label={$t('outline.item', { number })}
      value={text}
      oninput={(event) => {
        shown = event.currentTarget.value;
        oninput?.();
      }}
      {onblur}></textarea>
  </div>
  {#if noted}
    <span class="mark" role="img" aria-label={$t('note.has')}>
      <UiIcon name="note" />
    </span>
  {/if}
  {#if written}
    <span class="mark" role="img" aria-label={$t('outline.written')}>
      <UiIcon name="check" />
    </span>
  {/if}
  {#if menu.length}
    <span class="more"><Menu label={$t('outline.more')} items={menu} /></span>
  {:else}
    <IconButton class="more" icon="more" label={$t('outline.more')} disabled />
  {/if}
</div>

<style>
  .outline-row {
    position: relative;
    display: flex;
    gap: var(--space-1);
    align-items: flex-start;
    min-block-size: var(--size-row);
    padding-block: var(--space-1);
    padding-inline: calc(var(--space-2) + var(--row-level) * var(--space-4)) var(--space-1);
    border-radius: var(--radius-medium);
  }

  .outline-row:hover {
    background: var(--color-fill-hover);
  }

  .outline-row:active {
    background: var(--color-fill-pressed);
  }

  .outline-row[aria-current] {
    background: var(--color-selected-inactive);
  }

  .outline-row:focus-within {
    background: var(--color-selected);
  }

  /* A link bar in the essay points at this item (D105). */
  .outline-row.highlighted {
    background: var(--color-selected);
  }

  .outline-row:focus-visible {
    outline-offset: calc(-1 * var(--focus-ring-width));
  }

  .bar {
    position: absolute;
    inset-block: var(--space-1);
    inset-inline-start: 0;
    inline-size: var(--selected-bar-width);
    border-radius: var(--radius-small);
    background: var(--row-color);
  }

  .grip {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    inline-size: var(--size-target-min);
    block-size: var(--size-target-min);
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

  .disclosure {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    inline-size: var(--size-target-min);
    block-size: var(--size-target-min);
    padding: 0;
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--color-text-muted);
  }

  button.disclosure:hover:not(:disabled) {
    background: var(--color-fill-hover);
    color: var(--color-text);
  }

  button.disclosure:active:not(:disabled) {
    background: var(--color-fill-pressed);
  }

  .grow {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr);
    min-inline-size: 0;
    font-family: var(--font-text);
    text-align: start;
    unicode-bidi: isolate;
  }

  .grow::after,
  textarea {
    grid-area: 1 / 1;
    min-inline-size: 0;
    padding-block: var(--space-1) 0;
    padding-inline: var(--space-1);
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .grow::after {
    content: attr(data-value) ' ';
    visibility: hidden;
  }

  textarea {
    inline-size: 100%;
    overflow: hidden;
    margin: 0;
    border: 0;
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
    resize: none;
    unicode-bidi: isolate;
  }

  textarea:focus-visible {
    background: var(--color-surface-page);
  }

  .mark {
    display: inline-flex;
    flex: none;
    align-items: center;
    block-size: var(--size-target-min);
    color: var(--color-text-muted);
  }

  /* The button keeps its space, so that the text does not move. */
  .more,
  .outline-row > :global(.more) {
    display: inline-flex;
    flex: none;
    opacity: 0;
  }

  .outline-row:is(:hover, :focus-within, [aria-current]) > :is(.more, :global(.more)) {
    opacity: 1;
  }

  .more :global(.icon-button),
  .outline-row > :global(.icon-button.more) {
    inline-size: var(--size-target-min);
    block-size: var(--size-target-min);
  }
</style>
