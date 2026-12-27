<!-- The notice after an action, with Undo after a move to the trash (docs/design/components.md
     "Toast"). -->
<script lang="ts">
  import type { Writable } from 'svelte/store';
  import { t, type MessageKey } from '../i18n';
  import { undoNotice, undoTrash } from '../stores/sheet';
  import { isolate } from '../text/isolate';
  import { setPaused, tick, type UndoNotice } from '../ui/undoNotice';
  import Button from './Button.svelte';
  import IconButton from './IconButton.svelte';

  let {
    store = undoNotice,
    onundo = () => void undoTrash(),
    inline = false,
    message = 'toast.trashed',
    notes = [],
    values = {},
  }: {
    store?: Writable<UndoNotice | null>;
    /** Null gives a toast with no Undo button. */
    onundo?: (() => void) | null;
    /** For the gallery: the toast is in the page, not above the status bar. */
    inline?: boolean;
    /** The text of the notice. It has the parameter `title`. */
    message?: MessageKey;
    /** More lines below the message. */
    notes?: MessageKey[];
    /** More parameters of the message. */
    values?: Record<string, string>;
  } = $props();

  const STEP = 200;

  let box: HTMLElement;
  let hovered = $state(false);
  let focused = $state(false);
  // The element that had the focus before the toast.
  let from: HTMLElement | null = null;

  const shown = $derived($store !== null);
  // The last notice stays in the box while it fades out.
  let last = $state.raw<UndoNotice | null>(null);
  let lastNotes = $state.raw<MessageKey[]>([]);
  $effect(() => {
    if (!$store) return;
    last = $store;
    lastNotes = notes;
  });

  $effect(() => {
    if (!shown) {
      hovered = focused = false;
      return;
    }
    const timer = setInterval(() => store.update((n) => n && tick(n, STEP)), STEP);
    return () => clearInterval(timer);
  });

  $effect(() => {
    const paused = hovered || focused;
    if ($store && $store.paused !== paused) store.set(setPaused($store, paused));
  });

  function focusin(event: FocusEvent): void {
    focused = true;
    const before = event.relatedTarget as HTMLElement | null;
    if (before && !box.contains(before)) from = before;
  }

  function focusout(event: FocusEvent): void {
    if (!box.contains(event.relatedTarget as Node | null)) focused = false;
  }

  // The toast goes away, so it must give the focus back.
  function giveBack(): void {
    if (!box.contains(document.activeElement)) return;
    const editor = document.querySelector<HTMLElement>('[data-pane="editor"]');
    (from?.isConnected ? from : editor)?.focus();
  }

  function undo(): void {
    giveBack();
    onundo?.();
  }

  function close(): void {
    giveBack();
    store.set(null);
  }
</script>

<div
  bind:this={box}
  class={['toast', { shown, inline }]}
  role="status"
  data-pane={shown ? 'toast' : undefined}
  onpointerenter={() => (hovered = true)}
  onpointerleave={() => (hovered = false)}
  onfocusin={focusin}
  onfocusout={focusout}
>
  {#if last}
    <div class="text">
      <p>{$t(message, { title: isolate(last.title.trim() || $t('list.untitled')), ...values })}</p>
      {#each lastNotes as note (note)}<p>{$t(note)}</p>{/each}
    </div>
    {#if onundo}
      <Button variant="link" onclick={undo}>{$t('toast.undo')}</Button>
    {/if}
    <IconButton icon="close" label={$t('banner.dismiss')} onclick={close} />
  {/if}
</div>

<style>
  .toast {
    position: fixed;
    z-index: var(--layer-toast);
    inset-block-end: calc(var(--size-status) + var(--space-4));
    inset-inline: 0;
    display: flex;
    gap: var(--space-3);
    align-items: center;
    inline-size: fit-content;
    max-inline-size: calc(100% - 2 * var(--space-4));
    margin-inline: auto;
    padding-block: var(--space-2);
    padding-inline: var(--space-4) var(--space-2);
    border-radius: var(--radius-medium);
    background: var(--color-surface-raised);
    box-shadow: var(--shadow-raised);
    color: var(--color-text);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
    visibility: hidden;
    opacity: 0;
    transition:
      opacity var(--motion-base) var(--motion-ease),
      visibility var(--motion-base);
  }

  .shown {
    visibility: visible;
    opacity: 1;
  }

  .inline {
    position: static;
  }

  .text {
    min-inline-size: 0;
  }

  p {
    display: -webkit-box;
    min-inline-size: 0;
    overflow: hidden;
    margin: 0;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
</style>
