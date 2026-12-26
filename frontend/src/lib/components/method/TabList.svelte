<!--
  A row of tabs (specs/002-method-tools/contracts/screens.md). The selection follows the focus.
  When the names do not fit, a tab with an icon shows the icon only, with a tooltip.
-->
<script lang="ts" module>
  import type { IconName } from '../icons/UiIcon.svelte';

  export interface Tab {
    id: string;
    /** In the interface language. */
    name: string;
    icon?: IconName;
    disabled?: boolean;
  }
</script>

<script lang="ts">
  import { fromAction } from 'svelte/attachments';
  import UiIcon from '../icons/UiIcon.svelte';
  import { tooltip } from '../Tooltip';

  interface Props {
    tabs: Tab[];
    selected: string;
    /** The name of the list, in the interface language. */
    label: string;
    onselect: (id: string) => void;
    /** With a prefix, a tab has the id `{prefix}-tab-{id}` and controls `{prefix}-panel-{id}`. */
    prefix?: string;
  }

  let { tabs, selected, label, onselect, prefix }: Props = $props();

  function move(event: KeyboardEvent): void {
    const list = event.currentTarget as HTMLElement;
    const enabled = [...list.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const at = enabled.indexOf(event.target as HTMLButtonElement);
    // The arrows follow the interface direction.
    const forward = list.closest('[dir]')?.getAttribute('dir') === 'rtl' ? -1 : 1;
    const to = {
      ArrowRight: at + forward,
      ArrowLeft: at - forward,
      Home: 0,
      End: enabled.length - 1,
    }[event.key];
    if (to === undefined || at < 0 || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const next = enabled[(to + enabled.length) % enabled.length];
    next.focus();
    onselect(next.dataset.tab!);
  }

  function fit(list: HTMLElement) {
    // A new list of names needs a new measure.
    const icons = tabs.map((tab) => tab.name && tab.icon).every(Boolean);
    const measure = () => {
      list.classList.remove('compact');
      list.classList.toggle('compact', icons && list.scrollWidth > list.clientWidth);
    };
    measure();
    // jsdom has no ResizeObserver.
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }
</script>

<div class="tabs" role="tablist" aria-label={label} tabindex="-1" onkeydown={move} {@attach fit}>
  {#each tabs as tab (tab.id)}
    <button
      type="button"
      role="tab"
      id={prefix && `${prefix}-tab-${tab.id}`}
      aria-controls={prefix && `${prefix}-panel-${tab.id}`}
      aria-selected={tab.id === selected}
      aria-label={tab.name}
      tabindex={tab.id === selected ? 0 : -1}
      disabled={tab.disabled}
      data-tab={tab.id}
      onclick={() => onselect(tab.id)}
      {@attach fromAction(tooltip, () => ({ label: tab.name, onlyIfCut: true }))}
    >
      {#if tab.icon}<UiIcon name={tab.icon} />{/if}
      <span class="cut-name">{tab.name}</span>
    </button>
  {/each}
</div>

<style>
  .tabs {
    display: flex;
    flex: 1;
    gap: var(--space-1);
    overflow: hidden;
    min-inline-size: 0;
  }

  button {
    position: relative;
    display: inline-flex;
    flex: none;
    gap: var(--space-1);
    align-items: center;
    justify-content: center;
    min-inline-size: var(--size-icon-button);
    block-size: var(--size-icon-button);
    padding-inline: var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--color-text-muted);
    font: inherit;
    white-space: nowrap;
    transition: background-color var(--motion-fast) var(--motion-ease);
  }

  button:hover {
    background: var(--color-fill-hover);
    color: var(--color-text);
  }

  button:active {
    background: var(--color-fill-pressed);
  }

  button[aria-selected='true'] {
    background: var(--color-accent-subtle);
    color: var(--color-accent);
  }

  button:disabled {
    background: none;
    color: var(--color-text-muted);
    opacity: 0.5;
  }

  /* The list clips an outside focus ring. */
  button:focus-visible {
    outline-offset: calc(-1 * var(--focus-ring-width));
  }

  .tabs:global(.compact) button {
    padding-inline: 0;
  }

  /* The name stays in the control. The tooltip shows it, because it does not fit. */
  .tabs:global(.compact) .cut-name {
    position: absolute;
    overflow: hidden;
    inline-size: 1px;
    clip-path: inset(100%);
  }
</style>
