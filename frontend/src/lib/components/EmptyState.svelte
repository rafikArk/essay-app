<!-- A reason and one next action for an area with no content (docs/design/components.md "Empty state"). -->
<script lang="ts">
  import { displayKeys, keysOf, type ShortcutId } from '../shortcuts';
  import Button from './Button.svelte';
  import UiIcon, { type IconName } from './icons/UiIcon.svelte';

  let {
    icon = 'new-essay',
    title,
    reason,
    action,
  }: {
    icon?: IconName;
    title: string;
    reason: string;
    action?: { label: string; shortcut?: ShortcutId; onclick: () => void };
  } = $props();

  const keys = $derived(action?.shortcut && keysOf(action.shortcut));
</script>

<div class="empty">
  <UiIcon name={icon} />
  <p class="title">{title}</p>
  <p class="reason">{reason}</p>
  {#if action}
    <div class="action">
      <Button variant="primary" aria-keyshortcuts={keys} onclick={action.onclick}>
        {action.label}
      </Button>
      {#if keys}
        <bdi class="keys" dir="ltr">{displayKeys(keys)}</bdi>
      {/if}
    </div>
  {/if}
</div>

<style>
  /* `safe` keeps the start of a high content in a low area. */
  .empty {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-2);
    align-items: center;
    justify-content: safe center;
    min-block-size: 0;
    overflow-y: auto;
    padding: var(--space-4);
    text-align: center;
    overflow-wrap: anywhere;
  }

  .empty > :global(svg) {
    flex: none;
    inline-size: var(--size-icon-large);
    block-size: var(--size-icon-large);
    color: var(--color-text-muted);
    stroke-width: 0.75;
  }

  p {
    margin: 0;
  }

  .title {
    font-size: var(--text-body);
    font-weight: bold;
    line-height: var(--line-body);
  }

  .reason {
    color: var(--color-text-muted);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .action {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    align-items: center;
    margin-block-start: var(--space-2);
  }

  .keys {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }
</style>
