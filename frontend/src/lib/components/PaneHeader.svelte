<!-- The name of a pane and its actions (docs/design/components.md "Pane header"). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { fromAction } from 'svelte/attachments';
  import Name from './Name.svelte';
  import { tooltip } from './Tooltip';

  /** With no title, the children fill the header, for example with a tab list. */
  let { title, children }: { title?: string; children: Snippet } = $props();
</script>

<header class="pane-header">
  {#if title !== undefined}
    <h2 {@attach fromAction(tooltip, () => ({ label: title, onlyIfCut: true }))}>
      <Name text={title} />
    </h2>
  {/if}
  {@render children()}
</header>

<style>
  .pane-header {
    display: flex;
    flex: none;
    gap: var(--space-1);
    align-items: center;
    block-size: var(--size-bar);
    padding-inline: var(--space-4) var(--space-2);
  }

  h2 {
    flex: 1;
    min-inline-size: 0;
    margin: 0;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }
</style>
