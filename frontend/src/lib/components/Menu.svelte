<!-- A button and its menu (docs/design/components.md "Menu button and menu"). -->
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
    /** The key of the item, when two items can have the same label. */
    id?: string;
    /** The heading of a set of items. The items of one set must be adjacent. */
    section?: string;
    /** The depth of the item in a tree. */
    depth?: number;
    /** The keys of the item, in the aria-keyshortcuts syntax. The item shows the first key. */
    keys?: string;
    /** A new priority starts a new set. The parent can hide a set by its `data-priority`. */
    priority?: number;
    /** A second line. It is a path, left to right and cut in the middle. */
    detail?: string;
    /** `detail` is a text of the interface, not a path. */
    detailIsText?: boolean;
    /** The section name does not show. The separator stays. */
    quietSection?: boolean;
  }

  /** The end of a path: its last part, so that the cut is before it. */
  function pathEnd(path: string): number {
    const at = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
    return Math.max(at, path.length - 32, 0);
  }
</script>

<script lang="ts">
  import { fromAction } from 'svelte/attachments';
  import { displayKeys } from '../shortcuts';
  import Button from './Button.svelte';
  import { floating } from './floating';
  import IconButton from './IconButton.svelte';
  import UiIcon from './icons/UiIcon.svelte';
  import { tooltip } from './Tooltip';

  interface Props {
    /** The name of the button and of the menu, in the interface language. */
    label: string;
    items: MenuItem[];
    /** The icon of an icon button. */
    icon?: IconName;
    /** The visible text of a text button, for example the current block type. */
    text?: string;
    /** A short form of `text`. A container query of the parent selects the form that shows. */
    shortText?: string;
    open?: boolean;
    disabled?: boolean;
    /** An icon before the text of a text button. */
    leading?: IconName;
    /** The tooltip of a text button. It shows the keys too. */
    tip?: string;
    /** The keys that open the menu, for a text button. */
    'aria-keyshortcuts'?: string;
    /** The focus goes to the checked radio item, not to the first item. */
    focusChecked?: boolean;
  }

  let {
    label,
    items,
    icon = 'more',
    text,
    shortText,
    open = $bindable(false),
    disabled,
    leading,
    tip,
    'aria-keyshortcuts': keys,
    focusChecked,
  }: Props = $props();

  let root: HTMLElement;
  const opener = () => root.querySelector('button')!;
  // A menu that is open at mount attaches before `root` has its value.
  const before = (menu: HTMLElement) => menu.previousElementSibling as HTMLElement;
  const sorted = $derived([...items].sort((a, b) => Number(!!a.danger) - Number(!!b.danger)));
  // Adjacent items with the same section make one group.
  const parts = $derived.by(() => {
    const made: {
      section?: string;
      quiet?: boolean;
      danger: boolean;
      priority?: number;
      items: MenuItem[];
    }[] = [];
    for (const item of sorted) {
      const last = made.at(-1);
      const { section, priority } = item;
      const danger = !!item.danger;
      if (last && last.section === section && last.priority === priority && last.danger === danger) {
        last.items.push(item);
      } else made.push({ section, quiet: item.quietSection, danger, priority, items: [item] });
    }
    return made;
  });
  const marks = $derived(items.some((item) => item.icon || item.role));

  const toggle = () => (open = !open);
  const close = () => (open = false);
  // The keys skip an item that the parent hides. jsdom has no `checkVisibility`.
  const list = (menu: Element) =>
    [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')].filter(
      (item) => item.checkVisibility?.() ?? true,
    );
  // Run this after `floating`, so that the menu is visible.
  const focusFirst = (menu: HTMLElement) => {
    const found = list(menu);
    const checked = focusChecked
      ? found.find((item) => item.getAttribute('aria-checked') === 'true')
      : undefined;
    (checked ?? found[0])?.focus();
  };

  function choose(item: MenuItem): void {
    if (item.disabled) return;
    opener().focus();
    close();
    // The action can move the focus, so it comes last.
    item.onselect();
  }

  function onkeydown(event: KeyboardEvent & { currentTarget: HTMLElement }): void {
    if (event.key === 'Tab' || event.code === 'Tab') {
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
    <IconButton
      {icon}
      {label}
      {disabled}
      aria-haspopup="menu"
      aria-expanded={open}
      onclick={toggle}
    />
  {:else}
    <Button
      {disabled}
      aria-label={`${label}: ${text}`}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-keyshortcuts={keys}
      onclick={toggle}
      {@attach tip ? fromAction(tooltip, () => ({ label: tip, keys, wrap: true })) : undefined}
    >
      {#if leading}<UiIcon name={leading} />{/if}
      <bdi class="full-text">{text}</bdi>
      {#if shortText}<bdi class="short-text">{shortText}</bdi>{/if}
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
      {#snippet entry(item: MenuItem)}
        <button
          type="button"
          role={item.role ?? 'menuitem'}
          tabindex="-1"
          class={{ danger: item.danger }}
          data-priority={item.priority}
          aria-keyshortcuts={item.keys}
          style:padding-inline-start={item.depth
            ? `calc(var(--space-2) + ${item.depth} * var(--space-4))`
            : undefined}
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
          {#if item.detail === undefined}
            <bdi>{item.label}</bdi>
          {:else}
            <span class="lines">
              <bdi>{item.label}</bdi>
              {#if item.detailIsText}
                <bdi class="detail" dir="auto">{item.detail}</bdi>
              {:else}
                <bdi class="detail path" dir="ltr"
                  ><span class="detail-start">{item.detail.slice(0, pathEnd(item.detail))}</span><span
                    class="detail-end">{item.detail.slice(pathEnd(item.detail))}</span
                  ></bdi
                >
              {/if}
            </span>
          {/if}
          {#if item.keys}
            <bdi class="keys" dir="ltr" aria-hidden="true">
              {displayKeys(item.keys.split(' ')[0])}
            </bdi>
          {/if}
        </button>
      {/snippet}
      {#each parts as part, index (index)}
        {#if index > 0}
          <div role="separator" data-priority={part.priority}></div>
        {/if}
        {#if part.section}
          <div role="group" aria-label={part.section}>
            {#if !part.quiet}
              <div class="heading" aria-hidden="true">{part.section}</div>
            {/if}
            {#each part.items as item (item.id ?? item.label)}{@render entry(item)}{/each}
          </div>
        {:else}
          {#each part.items as item (item.id ?? item.label)}{@render entry(item)}{/each}
        {/if}
      {/each}
    </div>
  {/if}
</span>

<style>
  .menu-root {
    display: contents;
  }

  .menu-root :global(.short-text) {
    display: none;
  }

  .menu {
    min-inline-size: calc(var(--space-12) * 3);
    max-inline-size: calc(var(--space-12) * 7);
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

  [role^='menuitem']:active:not([aria-disabled='true']) {
    background: var(--color-fill-pressed);
  }

  [role^='menuitem'].danger {
    color: var(--color-danger);
  }

  [role^='menuitem'][aria-disabled='true'] {
    color: var(--color-text-muted);
  }

  [role^='menuitem'] bdi {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .lines {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
    padding-block: var(--space-1);
  }

  /* Each line starts where the menu starts. A name and a path keep their own direction. */
  .lines > bdi {
    text-align: match-parent;
  }

  .detail {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .path {
    display: flex;
    min-inline-size: 0;
  }

  /* A right-to-left menu puts a left-to-right path at the right side. */
  :global([dir='rtl']) .path {
    justify-content: flex-end;
  }

  .detail-start {
    overflow: hidden;
    min-inline-size: 0;
    text-overflow: ellipsis;
    white-space: pre;
  }

  .detail-end {
    flex: none;
    white-space: pre;
  }

  [role^='menuitem'] .keys {
    margin-inline-start: auto;
    padding-inline-start: var(--space-4);
    overflow: visible;
    color: var(--color-text-muted);
    font-size: var(--text-caption);
  }

  .heading {
    padding-block: var(--space-1);
    padding-inline: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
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
