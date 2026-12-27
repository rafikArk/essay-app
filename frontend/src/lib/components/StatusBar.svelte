<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { fromAction } from 'svelte/attachments';
  import type { MetaPatch } from '../api';
  import { formatNumber, t } from '../i18n';
  import { keysOf } from '../shortcuts';
  import type { SaveState } from '../stores/saver';
  import { stats, watchStats } from '../stores/stats';
  import { fileNotice } from '../stores/ui';
  import { isolate } from '../text/isolate';
  import { saveLabel } from '../ui/saveLabel';
  import StatusStepButton from './guide/StatusStepButton.svelte';
  import UiIcon from './icons/UiIcon.svelte';
  import TargetPopover from './method/TargetPopover.svelte';
  import { tooltip } from './Tooltip';

  let {
    editor,
    save,
    readOnly,
    onchange,
    targetOpen = $bindable(false),
  }: {
    editor: Editor;
    save: SaveState;
    /** The essay is in the trash, or a move to the trash is in progress. */
    readOnly: boolean;
    onchange: (patch: MetaPatch) => void;
    targetOpen?: boolean;
  } = $props();

  let opener = $state<HTMLButtonElement>();

  const label = $derived(saveLabel(save.status));

  $effect(() => watchStats(editor));
</script>

<footer data-tour="status-bar" aria-label={$t('status.label')}>
  <StatusStepButton />
  <span class={['save', { failed: save.status === 'error' }]}>
    {#if label.icon}
      <UiIcon name={label.icon} />
    {/if}
    {$t(label.key)}
  </span>
  <!-- The region stays, so that a screen reader hears a new text. -->
  <span role="status">
    {#if $fileNotice}
      {$t($fileNotice.key, { file: isolate($fileNotice.file) })}
    {/if}
  </span>
  <!-- The target stays at the inline-end when the counts wrap. -->
  <div class="end">
    <!-- The role puts the counts into the accessibility tree of WebKitGTK. -->
    <div class="counts" role="group">
      {#if $stats.selection}
        <span>
          {$t('status.selection', {
            words: formatNumber($stats.selection.words),
            chars: formatNumber($stats.selection.characters),
            sentences: formatNumber($stats.selection.sentences),
            paragraphs: formatNumber($stats.selection.paragraphs),
          })}
        </span>
      {/if}
      <span>{$t('status.words', { count: formatNumber($stats.essay.words) })}</span>
      <span>{$t('status.chars', { count: formatNumber($stats.essay.characters) })}</span>
      <span>{$t('status.sentences', { count: formatNumber($stats.essay.sentences) })}</span>
      <span>{$t('status.paragraphs', { count: formatNumber($stats.essay.paragraphs) })}</span>
    </div>
    <button
      type="button"
      class="target" data-tour="word-target"
      aria-haspopup="dialog"
      aria-expanded={targetOpen}
      aria-label={$stats.wordTarget === null
        ? undefined
        : $t('target.name', {
            words: formatNumber($stats.essay.words),
            target: formatNumber($stats.wordTarget),
          })}
      aria-keyshortcuts={keysOf('app.wordTarget')}
      bind:this={opener}
      onclick={() => (targetOpen = !targetOpen)}
      {@attach fromAction(tooltip, () => ({ label: $t('target.title'), keys: keysOf('app.wordTarget') }))}
    >
      <UiIcon name="target" />
      {#if $stats.wordTarget === null}
        {$t('target.set')}
      {:else}
        {$t('target.button', {
          words: formatNumber($stats.essay.words),
          target: formatNumber($stats.wordTarget),
        })}
      {/if}
    </button>
  </div>
  {#if targetOpen && opener}
    <TargetPopover
      {opener}
      target={$stats.wordTarget}
      words={$stats.essay.words}
      {readOnly}
      {onchange}
      onclose={() => (targetOpen = false)}
    />
  {/if}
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
  }

  .end {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    margin-inline-start: auto;
  }

  /* A quiet text button: no fill and no boundary at rest. */
  .target {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    block-size: var(--size-status);
    padding-block: 0;
    padding-inline: var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
    font: inherit;
    white-space: nowrap;
  }

  .target:hover {
    background: var(--color-fill-hover);
    color: var(--color-text);
  }

  .target:active {
    background: var(--color-fill-pressed);
  }
</style>
