<!-- The open library and the menu of libraries, at the bottom of the library pane
     (009 contracts/switcher-ui.md). -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { t } from '../i18n';
  import {
    listLibraries,
    openLibrary,
    showLibraryFolder,
    type LibraryItem,
    type LibraryList,
  } from '../api/libraries';
  import { report } from '../stores/library';
  import { openingNotice, panes, switcherOpen } from '../stores/ui';
  import { isolate } from '../text/isolate';
  import { showNotice } from '../ui/undoNotice';
  import Menu, { type MenuItem } from './Menu.svelte';

  const OPENING_MS = 3000;

  let list = $state.raw<LibraryList | null>(null);

  async function load(): Promise<void> {
    try {
      list = await listLibraries();
    } catch (error) {
      report(error);
    }
  }

  // The list loads at the start for the name, and again when the menu opens, for the states.
  let loaded = false;
  $effect(() => {
    if ($switcherOpen || !loaded) {
      loaded = true;
      untrack(() => void load());
    }
  });

  // A menu in a closed pane does not show.
  $effect(() => {
    if (!$panes.library) $switcherOpen = false;
  });
  onDestroy(() => switcherOpen.set(false));

  async function select(item: LibraryItem): Promise<void> {
    // A library that is not found does not open. The default library belongs to the app.
    if (item.state === 'open' || (item.state === 'notFound' && !item.isDefault)) return;
    try {
      await openLibrary(item.folder, false);
    } catch (error) {
      report(error);
      return;
    }
    openingNotice.set({ ...showNotice(0, item.name), remainingMs: OPENING_MS });
  }

  const items = $derived.by((): MenuItem[] => {
    const section = $t('libraries.section');
    const libraries = list ? [list.default, ...list.recent] : [];
    const commands: MenuItem[] = [
      // Phase 6 connects the dialogs (tasks.md T038).
      { label: $t('libraries.new'), onselect: () => {} },
      { label: $t('libraries.open'), onselect: () => {} },
      { label: $t('libraries.show'), onselect: () => void showLibraryFolder().catch(report) },
      {
        label: $t('libraries.remove'),
        onselect: () => {},
        disabled: !list?.recent.some((item) => !item.isDefault && item.state !== 'open'),
      },
    ];
    return [
      ...libraries.map((item): MenuItem => {
        const missing = item.state === 'notFound' && !item.isDefault;
        return {
          id: item.folder,
          label: item.isDefault
            ? `${isolate(item.name)} ${$t('libraries.defaultMark')}`
            : item.name,
          detail: missing ? $t('libraries.notFound') : item.folder,
          detailIsText: missing,
          role: 'menuitemradio',
          checked: item.state === 'open',
          section,
          onselect: () => void select(item),
        };
      }),
      ...commands.map((item) => ({
        ...item,
        section: $t('libraries.commands'),
        quietSection: true,
      })),
    ];
  });

  const name = $derived(list?.current.name ?? '');
</script>

<div class="switcher">
  <Menu
    label={$t('libraries.switcher')}
    text={name}
    leading="library"
    tip={name}
    aria-keyshortcuts="Control+Alt+O"
    focusChecked
    {items}
    bind:open={$switcherOpen}
  />
</div>

<style>
  .switcher {
    flex: none;
    padding: var(--space-2);
    border-block-start: 1px solid var(--color-separator);
  }

  .switcher :global(.menu-root > button) {
    justify-content: flex-start;
    inline-size: 100%;
    min-inline-size: 0;
    padding-inline: var(--space-2);
    border-color: transparent;
  }

  .switcher :global(.menu-root > button > .full-text) {
    overflow: hidden;
    min-inline-size: 0;
    margin-inline-end: auto;
    text-overflow: ellipsis;
  }

  .switcher :global(.menu-root > button > svg) {
    flex: none;
  }
</style>
