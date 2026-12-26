<!-- One essay of the sheet list: title, preview, date, star, and menu (005 FR-004, FR-019). -->
<script lang="ts">
  import { fromAction } from 'svelte/attachments';
  import type { SheetSummary } from '../api';
  import { t } from '../i18n';
  import { rowDate } from '../ui/rowDate';
  import BidiText from './BidiText.svelte';
  import IconButton from './IconButton.svelte';
  import './listRow.css';
  import Menu, { type MenuItem } from './Menu.svelte';
  import { tooltip } from './Tooltip';

  interface Props {
    sheet: SheetSummary;
    current: boolean;
    /** The time of the current sort field. */
    date: number;
    now: number;
    actions: MenuItem[];
    onopen: () => void;
    onkeydown?: (event: KeyboardEvent) => void;
    onstar: () => void;
  }

  let { sheet, current, date, now, actions, onopen, onkeydown, onstar }: Props = $props();

  const name = $derived(sheet.title.trim() || sheet.topic.trim());
  const excerpt = $derived(sheet.excerpt.trim());
  const title = $derived(name || excerpt);
</script>

<li class={['list-row', { starred: !sheet.trashed && sheet.starred }]} data-sheet={sheet.id}>
  <button
    type="button"
    class="row-main row"
    aria-current={current}
    onclick={onopen}
    {onkeydown}
    {@attach fromAction(tooltip, () => ({
      label: title || $t('list.untitled'),
      onlyIfCut: true,
    }))}
  >
    {#if title}
      <span class="name cut-name" lang={sheet.lang} dir={sheet.lang === 'ar' ? 'rtl' : 'ltr'}>
        <BidiText text={title} lang={sheet.lang} />
      </span>
    {:else}
      <span class="name cut-name">{$t('list.untitled')}</span>
    {/if}
    {#if name && excerpt}
      <span class="excerpt" lang={sheet.lang} dir={sheet.lang === 'ar' ? 'rtl' : 'ltr'}>
        <BidiText text={sheet.excerpt} lang={sheet.lang} />
      </span>
    {/if}
    <span class="date"><bdi>{rowDate(date, now, $t('list.yesterday'))}</bdi></span>
  </button>
  <div class="actions">
    {#if !sheet.trashed}
      <IconButton
        class="star"
        icon={sheet.starred ? 'star-filled' : 'star'}
        label={$t('list.star')}
        pressed={sheet.starred}
        onclick={onstar}
      />
    {/if}
    <Menu label={$t('list.actions')} items={actions} />
  </div>
</li>

<style>
  :global(.list-row) + .list-row {
    margin-block-start: var(--space-1);
  }

  .list-row > .row-main {
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    padding-block: var(--space-3) var(--space-1);
    padding-inline: var(--space-4);
  }

  .name,
  .excerpt {
    overflow: hidden;
  }

  .name {
    display: block;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .excerpt {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow-wrap: anywhere;
    color: var(--color-text-muted);
  }

  /* The line is as high as the actions, which are above its end. So a hover moves no text. */
  .date {
    display: flex;
    align-items: center;
    min-block-size: var(--size-icon-button);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  /* The actions stay in the focus order while they do not show. */
  .actions {
    position: absolute;
    inset-block-end: var(--space-1);
    inset-inline-end: var(--space-2);
    display: flex;
    opacity: 0;
  }

  .list-row:is(:hover, :focus-within, :has(> [aria-current='true']), .starred) > .actions {
    opacity: 1;
  }

  /* A starred essay shows its star at all times, but not the menu button. */
  .starred:not(:hover, :focus-within, :has(> [aria-current='true']))
    > .actions
    > :global(.menu-root) {
    opacity: 0;
  }
</style>
