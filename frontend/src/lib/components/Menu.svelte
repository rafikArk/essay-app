<!-- A button and its menu (contracts/components.md "Menu button and menu"). -->
<script lang="ts" module>
  import type { IconName } from './icons/UiIcon.svelte';

  export interface MenuItem {
    label: string;
    onselect: () => void;
    icon?: IconName;
    /** The default is `menuitem`. */
    role?: 'menuitemradio' | 'menuitemcheckbox';
    checked?: boolean;
    /** A destructive item. It goes last, after a separator. */
    danger?: boolean;
    disabled?: boolean;
  }
</script>

<script lang="ts">
  import Button from './Button.svelte';
  import { floating } from './floating';
  import IconButton from './IconButton.svelte';
  import UiIcon from './icons/UiIcon.svelte';

  interface Props {
    /** The name of the button and of the menu, in the interface language. */
    label: string;
    items: MenuItem[];
    /** The icon of an icon button. */
    icon?: IconName;
    /** The visible text of a text button, for example the current block type. */
    text?: string;
    open?: boolean;
  }

  let { label, items, icon = 'more', text, open = $bindable(false) }: Props = $props();

  let root: HTMLElement;
  const opener = () => root.querySelector('button')!;
  // A menu that is open at mount attaches before `root` has its value.
  const before = (menu: HTMLElement) => menu.previousElementSibling as HTMLElement;
  const sorted = $derived([...items].sort((a, b) => Number(!!a.danger) - Number(!!b.danger)));
  const marks = $derived(items.some((item) => item.icon || item.role));

  const toggle = () => (open = !open);
  const close = () => (open = false);
  const list = (menu: Element) => [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
  // Run this after `floating`, so that the menu is visible.
  const focusFirst = (menu: HTMLElement) => list(menu)[0]?.focus();

  function choose(item: MenuItem): void {
    if (item.disabled) return;
    opener().focus();
    close();
    // The action can move the focus, so it comes last.
    item.onselect();
  }

  function onkeydown(event: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (event.key === 'Tab') {
      // The browser then moves the focus on from the button.
      opener().focus();
      close();
      return;
    }
    const found = list(event.currentTarget);
    const at = found.indexOf(document.activeElement as HTMLElement);
    const next: Record<string, number> = {
      ArrowDown: (at + 1) % found.length,
      ArrowUp: (at - 1 + found.length) % found.length,
      Home: 0,
      End: found.length - 1,
    };
    if (event.key in next) found[next[event.key]].focus();
    else if (event.key === 'Enter' || event.key === ' ') found[at]?.click();
    else return;
    // A list row around the menu must not get these keys.
    event.preventDefault();
    event.stopPropagation();
  }
</script>

<span bind:this={root} class="menu-root">
  {#if text === undefined}
    <IconButton {icon} {label} aria-haspopup="menu" aria-expanded={open} onclick={toggle} />
  {:else}
    <Button
      aria-label={`${label}: ${text}`}
      aria-haspopup="menu"
      aria-expanded={open}
      onclick={toggle}
    >
      <bdi>{text}</bdi>
      <UiIcon name="chevron-down" />
    </Button>
  {/if}
  {#if open}
    <div
      class="floating menu"
      role="menu"
      tabindex="-1"
      aria-label={label}
      {onkeydown}
      {@attach floating({ opener: before, close })}
      {@attach focusFirst}
    >
      {#each sorted as item, index (item.label)}
        {#if item.danger && index > 0 && !sorted[index - 1].danger}
          <div role="separator"></div>
        {/if}
        <button
          type="button"
          role={item.role ?? 'menuitem'}
          tabindex="-1"
          class={{ danger: item.danger }}
          aria-checked={item.role ? !!item.checked : undefined}
          aria-disabled={item.disabled || undefined}
          onclick={() => choose(item)}
        >
          {#if marks}
            <span class="mark">
              {#if item.checked}<UiIcon name="check" />{:else if item.icon}<UiIcon
                  name={item.icon}
                />{/if}
            </span>
          {/if}
          <span>{item.label}</span>
        </button>
      {/each}
    </div>
  {/if}
</span>

<style>
  .menu-root {
    display: contents;
  }

  .menu {
    min-inline-size: calc(var(--space-12) * 3);
    padding: var(--space-1);
  }

  [role^='menuitem'] {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    inline-size: 100%;
    min-block-size: var(--size-row);
    padding-block: 0;
    padding-inline: var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--color-text);
    font: inherit;
    text-align: start;
    white-space: nowrap;
  }

  [role^='menuitem']:is(:hover, :focus-visible) {
    background: var(--color-fill-hover);
  }

  [role^='menuitem'].danger {
    color: var(--color-danger);
  }

  [role^='menuitem'][aria-disabled='true'] {
    color: var(--color-text-muted);
  }

  .mark {
    display: inline-flex;
    flex: none;
    inline-size: var(--space-4);
  }

  [role='separator'] {
    margin-block: var(--space-1);
    border-block-start: 1px solid var(--color-separator);
  }
</style>
