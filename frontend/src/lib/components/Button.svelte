<!-- A text button (docs/design/components.md "Button"). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';

  interface Props extends HTMLButtonAttributes {
    variant?: 'primary' | 'secondary' | 'danger' | 'danger-quiet' | 'link';
    children: Snippet;
  }

  let { variant = 'secondary', children, onclick, class: extra, ...rest }: Props = $props();

  // `aria-disabled` keeps the focus on the button, so the click must stop here.
  const off = $derived(rest['aria-disabled'] === true || rest['aria-disabled'] === 'true');
</script>

<button type="button" {...rest} class={[variant, extra]} onclick={off ? undefined : onclick}>
  {@render children()}
</button>

<style>
  button {
    display: inline-flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: center;
    block-size: var(--size-control);
    padding-block: 0;
    padding-inline: var(--space-4);
    border: 1px solid transparent;
    border-radius: var(--radius-small);
    font: inherit;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
    white-space: nowrap;
    transition: background-color var(--motion-fast) var(--motion-ease);
  }

  .primary {
    background: var(--color-accent);
    color: var(--color-text-on-accent);
  }

  .primary:hover,
  .primary:active {
    background: var(--color-accent-hover);
  }

  .secondary,
  .danger-quiet {
    border-color: var(--color-border-control);
    background: transparent;
    color: var(--color-text);
  }

  .danger-quiet {
    color: var(--color-danger);
  }

  .secondary:hover,
  .danger-quiet:hover {
    background: var(--color-fill-hover);
  }

  .secondary:active,
  .danger-quiet:active {
    background: var(--color-fill-pressed);
  }

  .danger {
    background: var(--color-danger);
    color: var(--color-text-on-danger);
  }

  .danger:hover,
  .danger:active {
    background: var(--color-danger-hover);
  }

  .link {
    padding-inline: 0;
    background: none;
    color: var(--color-accent);
  }

  .link:hover {
    text-decoration: underline;
  }

  /* Muted text has no contrast on a filled button, so a disabled button has no fill.
     The second selector keeps the hover fill of a variant off a disabled button (D89). */
  button:is(:disabled, [aria-disabled='true']),
  button:is(:disabled, [aria-disabled='true']):is(:hover, :active) {
    border-color: var(--color-border-control);
    background: transparent;
    color: var(--color-text-muted);
    text-decoration: none;
  }

  .link:is(:disabled, [aria-disabled='true']),
  .link:is(:disabled, [aria-disabled='true']):is(:hover, :active) {
    border-color: transparent;
  }
</style>
