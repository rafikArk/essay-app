<!-- A button that shows an icon only (docs/design/components.md "Icon button", "Toggle button"). -->
<script lang="ts">
  import { fromAction } from 'svelte/attachments';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { keysOf, type ShortcutId } from '../shortcuts';
  import UiIcon, { type IconName } from './icons/UiIcon.svelte';
  import { tooltip } from './Tooltip';

  interface Props extends HTMLButtonAttributes {
    icon: IconName;
    /** The name of the button, in the interface language. */
    label: string;
    /** Set this for a toggle button. */
    pressed?: boolean;
    shortcut?: ShortcutId;
    /** The tooltip text when it is not the name, for example the reason of a disabled state. */
    tip?: string;
  }

  let { icon, label, pressed, shortcut, tip, onclick, class: extra, ...rest }: Props = $props();

  const keys = $derived(shortcut && keysOf(shortcut));
  const off = $derived(rest['aria-disabled'] === true || rest['aria-disabled'] === 'true');
</script>

<button
  type="button"
  {...rest}
  class={['icon-button', extra]}
  aria-label={label}
  {...tip ? { 'aria-description': tip } : {}}
  aria-pressed={pressed}
  aria-keyshortcuts={keys}
  onclick={off ? undefined : onclick}
  {@attach fromAction(tooltip, () => ({ label: tip ?? label, keys }))}
>
  <UiIcon name={icon} />
</button>

<style>
  .icon-button {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    inline-size: var(--size-icon-button);
    block-size: var(--size-icon-button);
    padding: 0;
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--color-text-muted);
    transition: background-color var(--motion-fast) var(--motion-ease);
  }

  .icon-button:hover {
    background: var(--color-fill-hover);
    color: var(--color-text);
  }

  .icon-button:active {
    background: var(--color-fill-pressed);
  }

  .icon-button[aria-pressed='true'] {
    background: var(--color-accent-subtle);
    color: var(--color-accent);
  }

  /* Clearly lighter than at rest, about 2:1. FR-016 exempts disabled controls. */
  .icon-button:is(:disabled, [aria-disabled='true']) {
    background: none;
    color: var(--color-icon-disabled);
  }
</style>
