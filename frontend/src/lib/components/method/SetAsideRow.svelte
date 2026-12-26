<!-- One set-aside entry as a list row (specs/002-method-tools/contracts/screens.md "Set aside tab"). -->
<script lang="ts">
  import { t } from '../../i18n';
  import { keysOf } from '../../shortcuts';
  import type { EssayLang } from '../../text/bidi';
  import BidiText from '../BidiText.svelte';
  import Menu, { type MenuItem } from '../Menu.svelte';
  import '../listRow.css';

  interface Props {
    excerpt: string;
    lang: EssayLang;
    /** The saved date in the form of a list row. */
    date: string;
    /** The text of the origin item, when the item is there. */
    origin?: string | null;
    selected?: boolean;
    readOnly?: boolean;
    onselect?: () => void;
    onputback?: (where: 'origin' | 'cursor') => void;
    ondelete?: () => void;
  }

  let {
    excerpt,
    lang,
    date,
    origin = null,
    selected = false,
    readOnly = false,
    onselect,
    onputback,
    ondelete,
  }: Props = $props();

  const dir = $derived(lang === 'ar' ? 'rtl' : 'ltr');
  const actions = $derived<MenuItem[]>([
    {
      label: $t('setAside.putBack'),
      keys: keysOf('setAside.putBack'),
      onselect: () => onputback?.('origin'),
    },
    {
      label: $t('setAside.putBackCursor'),
      keys: keysOf('setAside.putBackCursor'),
      onselect: () => onputback?.('cursor'),
    },
    {
      label: $t('setAside.delete'),
      icon: 'trash',
      keys: keysOf('setAside.delete'),
      danger: true,
      onselect: () => ondelete?.(),
    },
  ]);

  function keydown(event: KeyboardEvent): void {
    if (readOnly || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Enter') onputback?.(event.shiftKey ? 'cursor' : 'origin');
    else if (event.key === 'Delete' && !event.shiftKey) ondelete?.();
    else return;
    // The key of a button also clicks it.
    event.preventDefault();
  }
</script>

<div class="set-aside-row list-row">
  <button
    type="button"
    class="row-main"
    aria-current={selected || undefined}
    aria-keyshortcuts={readOnly ? undefined : 'Enter Shift+Enter Delete'}
    onclick={onselect}
    onfocus={onselect}
    onkeydown={keydown}
  >
    <span class="excerpt" {dir} {lang}><BidiText text={excerpt} {lang} clamped /></span>
    <span class="meta">
      <span class="date"><bdi>{date}</bdi></span>
      {#if origin}
        <span class="origin" {dir} {lang}><BidiText text={origin} {lang} /></span>
      {/if}
    </span>
  </button>
  {#if !readOnly}
    <span class="row-action">
      <Menu label={$t('setAside.actions')} items={actions} />
    </span>
  {/if}
</div>

<style>
  .list-row > .row-main {
    flex-direction: column;
    gap: 0;
    align-items: stretch;
  }

  /* The open menu keeps its button. */
  .list-row > .row-action:has(:global([aria-expanded='true'])) {
    inline-size: var(--size-icon-button);
    opacity: 1;
  }

  .excerpt {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    font-family: var(--font-text);
    text-align: start;
    overflow-wrap: anywhere;
    unicode-bidi: isolate;
  }

  .meta {
    display: flex;
    gap: var(--space-2);
    min-inline-size: 0;
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .date {
    flex: none;
  }

  .origin {
    overflow: hidden;
    min-inline-size: 0;
    text-overflow: ellipsis;
    white-space: nowrap;
    unicode-bidi: isolate;
  }
</style>
