<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { formatNumber, t } from '../i18n';
  import type { SaveState } from '../stores/saver';
  import { stats, watchStats } from '../stores/stats';
  import { saveLabel } from '../ui/saveLabel';
  import UiIcon from './icons/UiIcon.svelte';

  let { editor, save }: { editor: Editor; save: SaveState } = $props();

  const label = $derived(saveLabel(save.status));

  $effect(() => watchStats(editor));
</script>

<footer aria-label={$t('status.label')}>
  <span class={['save', { failed: save.status === 'error' }]}>
    {#if label.icon}
      <UiIcon name={label.icon} />
    {/if}
    {$t(label.key)}
  </span>
  <div class="counts">
    <span>{$t('status.words', { count: formatNumber($stats.essay.words) })}</span>
    <span>{$t('status.chars', { count: formatNumber($stats.essay.chars) })}</span>
    {#if $stats.selection}
      <span>
        {$t('status.selection', {
          words: formatNumber($stats.selection.words),
          chars: formatNumber($stats.selection.chars),
        })}
      </span>
    {/if}
  </div>
</footer>

<style>
  /* The selection counts can need a second line in a narrow pane. */
  footer {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-4);
    min-block-size: var(--size-status);
    padding-inline: var(--space-4);
    background: var(--color-surface-page);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  /* A fixed minimum width keeps the counts in place when the state changes. */
  .save {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    min-inline-size: var(--size-save-label);
    white-space: nowrap;
  }

  .failed :global(svg) {
    color: var(--color-danger);
  }

  .counts {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    column-gap: var(--space-4);
    margin-inline-start: auto;
  }
</style>
