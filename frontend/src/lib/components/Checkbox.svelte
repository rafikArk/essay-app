<!-- A form checkbox with its label at the inline-end (docs/design/components.md "Checkbox (form)"). -->
<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLInputAttributes, 'type' | 'checked'> {
    label: string;
    checked?: boolean;
  }

  let { label, checked = $bindable(false), ...rest }: Props = $props();
</script>

<!-- The label is a part of the target. -->
<label>
  <input type="checkbox" {...rest} bind:checked />
  <span>{label}</span>
</label>

<style>
  label {
    display: flex;
    gap: var(--space-1);
    align-items: flex-start;
    min-block-size: var(--size-target-min);
    cursor: pointer;
  }

  /* The box is 16 px. The target is 24 px, at the center of the first line. */
  input {
    -webkit-appearance: none;
    appearance: none;
    flex: none;
    position: relative;
    inline-size: var(--size-target-min);
    block-size: var(--size-target-min);
    margin: 0;
    margin-block-start: calc((var(--line-ui) - var(--size-target-min)) / 2);
    cursor: pointer;
  }

  input::before {
    content: '';
    position: absolute;
    inset: var(--space-1);
    border: 1px solid var(--color-border-control);
    border-radius: var(--radius-small);
  }

  label:hover input::before {
    border-color: var(--color-text-muted);
  }

  label:active input:not(:checked, :disabled)::before {
    background: var(--color-fill-pressed);
  }

  input:checked::before,
  label:hover input:checked::before {
    border-color: var(--color-accent);
    background: var(--color-accent);
  }

  /* The check mark is a clip path, so it is the same shape in both directions. */
  input:checked::after {
    content: '';
    position: absolute;
    inset: var(--space-1);
    background: var(--color-text-on-accent);
    clip-path: var(--shape-check);
  }

  input:disabled::before {
    border-color: var(--color-border-control);
    background: transparent;
  }

  input:disabled:checked::after {
    background: var(--color-text-muted);
  }

  label:has(input:disabled) {
    color: var(--color-text-muted);
    cursor: default;
  }
</style>
