<!-- A minimal sheet list. The library feature adds filter, sort, and actions. -->
<script lang="ts">
  import type { SheetSummary } from '../api';
  import { t } from '../i18n';
  import BidiText from './BidiText.svelte';

  let {
    sheets,
    openId,
    onopen,
    onnew,
  }: {
    sheets: SheetSummary[];
    openId?: number;
    onopen: (id: number) => void;
    onnew: () => void;
  } = $props();

  const nameOf = (sheet: SheetSummary) => sheet.title.trim() || sheet.topic.trim();
</script>

<nav class="sheet-list" aria-label={$t('list.label')}>
  <button type="button" class="new" aria-keyshortcuts="Control+N" onclick={onnew}>
    {$t('list.new')}
  </button>
  <ul>
    {#each sheets as sheet (sheet.id)}
      <li>
        <button
          type="button"
          class="row"
          aria-current={sheet.id === openId}
          onclick={() => onopen(sheet.id)}
        >
          {#if nameOf(sheet) || sheet.excerpt.trim()}
            <span class="name" lang={sheet.lang} dir={sheet.lang === 'ar' ? 'rtl' : 'ltr'}>
              <BidiText text={nameOf(sheet) || sheet.excerpt} lang={sheet.lang} />
            </span>
          {:else}
            <span class="name">{$t('list.untitled')}</span>
          {/if}
          {#if nameOf(sheet) && sheet.excerpt.trim()}
            <span class="excerpt" lang={sheet.lang} dir={sheet.lang === 'ar' ? 'rtl' : 'ltr'}>
              <BidiText text={sheet.excerpt} lang={sheet.lang} />
            </span>
          {/if}
        </button>
      </li>
    {/each}
  </ul>
</nav>

<style>
  .sheet-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-block-size: 0;
    padding: var(--space-2);
    border-inline-end: 1px solid var(--color-border);
    background: var(--color-sheet-list);
  }

  ul {
    overflow-y: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: block;
    inline-size: 100%;
    padding: var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
    text-align: start;
  }

  .row[aria-current='true'] {
    background: var(--color-selection);
  }

  .name,
  .excerpt {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-weight: 700;
  }

  .excerpt {
    color: var(--color-text-muted);
    font-size: var(--text-small);
  }
</style>
