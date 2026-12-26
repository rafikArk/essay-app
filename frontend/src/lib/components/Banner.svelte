<!-- A lasting message under the top bar, in the text column (docs/design/components.md "Banner"). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t } from '../i18n';
  import IconButton from './IconButton.svelte';
  import UiIcon from './icons/UiIcon.svelte';

  let {
    kind,
    children,
    actions,
    onclose,
  }: {
    /** The danger kind is an alert. It has no close button for a save failure (FR-027). */
    kind: 'danger' | 'warning' | 'info';
    children: Snippet;
    actions?: Snippet;
    onclose?: () => void;
  } = $props();

  const icons = { danger: 'error', warning: 'warning', info: 'info' } as const;
</script>

<div class="column">
  <div class={['banner', kind]} role={kind === 'danger' ? 'alert' : 'status'}>
    <span class="kind"><UiIcon name={icons[kind]} /></span>
    <p>{@render children()}</p>
    {#if onclose}
      <IconButton icon="close" label={$t('banner.dismiss')} onclick={onclose} />
    {/if}
    {#if actions}
      <div class="actions">{@render actions()}</div>
    {/if}
  </div>
</div>

<style>
  .column {
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block-start: var(--space-2);
    padding-inline: var(--column-padding);
  }

  .banner {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-3);
    align-items: center;
    padding-block: var(--space-3);
    padding-inline: var(--space-4);
    border: 1px solid transparent;
    border-radius: var(--radius-medium);
    color: var(--color-text);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .kind {
    display: flex;
  }

  p {
    /* In a narrow column, this width moves the actions under the message. */
    flex: 1 1 calc(var(--space-12) * 4);
    min-inline-size: 0;
    margin: 0;
    overflow-wrap: anywhere;
  }

  .actions {
    display: flex;
    gap: var(--space-2);
    margin-inline-start: auto;
  }

  .danger {
    background: var(--color-danger-subtle);
  }

  .danger .kind {
    color: var(--color-danger);
  }

  .warning {
    background: var(--color-warning-subtle);
  }

  .warning .kind {
    color: var(--color-warning);
  }

  .info {
    border-color: var(--color-separator);
    background: var(--color-surface-pane);
  }

  .info .kind {
    color: var(--color-text-muted);
  }
</style>
