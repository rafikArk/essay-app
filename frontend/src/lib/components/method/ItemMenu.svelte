<!--
  The item menu of a block: each item with its level indent, and "No item" (FR-009). It opens
  next to the block (specs/002-method-tools/contracts/screens.md "Links in the essay").
-->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { untrack } from 'svelte';
  import { t } from '../../i18n';
  import { linkBlock, unlinkBlock } from '../../method/commands';
  import { itemOfBlock, outlineItems } from '../../method/query';
  import Menu, { type MenuItem } from '../Menu.svelte';

  interface Props {
    editor: Editor;
    blockId: string;
    onclose: () => void;
    /** For the gallery: the button is in the page, and the menu is closed. */
    inline?: boolean;
  }

  let { editor, blockId, onclose, inline = false }: Props = $props();

  let root: HTMLElement;
  let open = $state(untrack(() => !inline));
  const doc = untrack(() => editor.state.doc);
  const current = $derived(itemOfBlock(doc, blockId)?.id ?? null);

  // The button is at the inline start of the block, so the menu opens there.
  function corner(): { x: number; y: number } {
    let found = { x: 0, y: 0 };
    doc.forEach((node, pos) => {
      if (node.attrs.id !== blockId) return;
      const element = editor.view.nodeDOM(pos) as HTMLElement;
      const rect = element.getBoundingClientRect();
      found = {
        x: getComputedStyle(element).direction === 'rtl' ? rect.right : rect.left,
        y: Math.max(rect.top, 0),
      };
    });
    return found;
  }
  // A screen position, as in `floating.ts`, so it is not a logical property.
  function atBlock(node: HTMLElement): void {
    if (inline) return;
    const { x, y } = untrack(corner);
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
  }

  function link(id: string | null): void {
    const tr = id ? linkBlock(editor.state, blockId, id) : unlinkBlock(editor.state, blockId);
    if (tr) editor.view.dispatch(tr);
  }

  const entries = $derived<MenuItem[]>(
    [...outlineItems(doc), null].map((item) => ({
      id: item?.id ?? 'none',
      label: item ? item.text || $t('outline.noText') : $t('outline.noItem'),
      depth: item ? item.level - 1 : 0,
      role: 'menuitemradio',
      checked: (item?.id ?? null) === current,
      onselect: () => link(item?.id ?? null),
    })),
  );

  $effect(() => {
    if (open || inline) return;
    // A click in another place keeps its own focus.
    const held = root.contains(document.activeElement) || document.activeElement === document.body;
    if (held) editor.view.focus();
    onclose();
  });
</script>

<span
  bind:this={root}
  class={['item-menu', { inline }]}
  {@attach atBlock}
>
  <Menu label={$t('shortcuts.linkBlock')} icon="outline" items={entries} bind:open />
</span>

<style>
  /* The button is only the anchor of the menu. */
  .item-menu {
    position: fixed;
    inline-size: 0;
    overflow: hidden;
    opacity: 0;
  }

  .item-menu.inline {
    position: static;
    inline-size: auto;
    opacity: 1;
  }
</style>
