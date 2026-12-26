<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { formatNumber, t } from '../i18n';
  import { stats, watchStats } from '../stores/stats';

  let { editor }: { editor: Editor } = $props();

  $effect(() => watchStats(editor));
</script>

<footer aria-label={$t('status.label')}>
  <span>{$t('status.words', { count: formatNumber($stats.essay.words) })}</span>
  <span>{$t('status.chars', { count: formatNumber($stats.essay.chars) })}</span>
  {#if $stats.selection}
    <span class="selection">
      {$t('status.selection', {
        words: formatNumber($stats.selection.words),
        chars: formatNumber($stats.selection.chars),
      })}
    </span>
  {/if}
</footer>

<style>
  footer {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    padding: var(--space-1) var(--space-4);
    border-block-start: 1px solid var(--color-separator);
    color: var(--color-text-muted);
    font-size: 0.875rem;
  }

  .selection {
    margin-inline-start: auto;
  }
</style>
