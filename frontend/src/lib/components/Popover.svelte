<!--
  A non-modal panel (docs/design/components.md "Popover"). The parent shows it with `{#if}`.
  Escape and a click outside call `onclose`, and the focus goes back to the opener.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Side } from '../ui/place';
  import { floating } from './floating';

  interface Props {
    opener: HTMLElement;
    /** The name of the panel, in the interface language. */
    label: string;
    onclose: () => void;
    side?: Side;
    /** The box that the panel opens next to, for example a row. The default is the opener. */
    anchor?: HTMLElement;
    children: Snippet;
  }

  let { opener, label, onclose, side, anchor, children }: Props = $props();

  // Run this after `floating`, so that the panel is visible.
  const focusFirst = (panel: HTMLElement) =>
    (panel.querySelector<HTMLElement>('input, select, textarea, button') ?? panel).focus();
</script>

<div
  class="floating popover-panel"
  role="dialog"
  tabindex="-1"
  aria-label={label}
  {@attach floating({ opener: () => opener, close: () => onclose(), side, anchor: () => anchor })}
  {@attach focusFirst}
>
  {@render children()}
</div>

<style>
  .popover-panel {
    padding: var(--space-4);
  }
</style>
