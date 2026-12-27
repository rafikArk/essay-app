<!-- The one row at the top of the editor pane (docs/design/components.md "Editor top bar"). -->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { t } from '../i18n';
  import { labelOf } from '../shortcuts';
  import { methodPane, narrow, panes, toggleMethodPane, togglePane } from '../stores/ui';
  import TourButton from '../tour/TourButton.svelte';
  import IconButton from './IconButton.svelte';
  import Toolbar from './Toolbar.svelte';

  interface Props {
    /** Not set when no essay can change. */
    editor?: Editor;
    /** True when text scrolls under the bar. */
    scrolled?: boolean;
    /** True when an essay is open, so the method pane can show. */
    method?: boolean;
    /** Opens find. The button shows only with this. */
    onfind?: () => void;
    /** Opens Rewrite. The button shows only with this. */
    onrewrite?: () => void;
    onreorder?: () => void;
    onsettings: () => void;
    /** Opens the shortcut list. The button shows only with this. */
    onshortcuts?: () => void;
  }

  let { editor, scrolled, method, onfind, onrewrite, onreorder, onsettings, onshortcuts }: Props = $props();
</script>

<div class={['top-bar', { scrolled }]}>
  <IconButton
    icon="library-pane"
    data-tour="pane-buttons"
    label={$t(labelOf('app.libraryPane'))}
    shortcut="app.libraryPane"
    pressed={$panes.library}
    onclick={() => togglePane('library')}
  />
  <IconButton
    icon="sheet-list-pane"
    data-tour="pane-buttons"
    label={$t(labelOf('app.sheetListPane'))}
    shortcut="app.sheetListPane"
    pressed={$panes.sheetList && !(method && $methodPane.open && $narrow)}
    onclick={() => togglePane('sheetList')}
  />
  <span class="separator"></span>
  <div class="middle">
    {#if editor}
      {#key editor}
        <Toolbar {editor} />
      {/key}
    {/if}
  </div>
  {#if onfind}
    <IconButton icon="search" label={$t(labelOf('find.open'))} shortcut="find.open" onclick={onfind} />
  {/if}
  {#if onrewrite}
    <IconButton
      icon="rewrite"
      data-tour="rewrite-button"
      label={$t(labelOf('editor.rewrite'))}
      shortcut="editor.rewrite"
      onclick={onrewrite}
    />
  {/if}
  {#if onreorder}
    <IconButton
      icon="reorder"
      label={$t(labelOf('editor.reorder'))}
      shortcut="editor.reorder"
      onclick={onreorder}
    />
  {/if}
  {#if method}
    <IconButton
      icon="method-pane"
      label={$t(labelOf('app.methodPane'))}
      shortcut="app.methodPane"
      pressed={$methodPane.open}
      onclick={toggleMethodPane}
    />
  {/if}
  {#if onshortcuts}
    <IconButton
      icon="keyboard"
      label={$t(labelOf('app.shortcutList'))}
      shortcut="app.shortcutList"
      onclick={onshortcuts}
    />
  {/if}
  <TourButton />
  <IconButton
    icon="settings"
    label={$t(labelOf('app.settings'))}
    shortcut="app.settings"
    onclick={onsettings}
  />
</div>

<style>
  .top-bar {
    position: relative;
    z-index: var(--layer-bar);
    display: flex;
    flex: none;
    gap: var(--space-1);
    align-items: center;
    box-sizing: border-box;
    block-size: var(--size-bar);
    padding-inline: var(--space-1);
    border-block-end: 1px solid transparent;
    background: var(--color-surface-page);
  }

  .scrolled {
    border-block-end-color: var(--color-separator);
  }

  .separator {
    align-self: stretch;
    margin-block: var(--space-3);
    border-inline-start: 1px solid var(--color-separator);
  }

  /* The toolbar takes this width. The end buttons stay at the end with no toolbar. */
  .middle {
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr);
    min-inline-size: 0;
  }
</style>
