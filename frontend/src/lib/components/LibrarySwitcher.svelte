<!-- The open library and the menu of libraries, at the bottom of the library pane
     (009 contracts/switcher-ui.md). -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { t } from '../i18n';
  import {
    chooseFolder,
    inspectFolder,
    listLibraries,
    openLibrary,
    removeLibrary,
    showLibraryFolder,
    type LibraryItem,
    type LibraryList,
  } from '../api/libraries';
  import { report } from '../stores/library';
  import { showOpening } from '../stores/openingNotice';
  import { panes, switcherOpen } from '../stores/ui';
  import { isolate, isolateLtr } from '../text/isolate';
  import Button from './Button.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import Dialog from './Dialog.svelte';
  import Menu, { type MenuItem } from './Menu.svelte';
  import NewLibraryDialog from './NewLibraryDialog.svelte';
  import RemoveLibrariesDialog from './RemoveLibrariesDialog.svelte';

  let {
    sample,
  }: {
    /** A list for the gallery. The menu starts open, and no list loads. */
    sample?: LibraryList;
  } = $props();

  const id = $props.id();
  let sampleOpen = $state(true);
  // The one dialog that is open.
  let dialog = $state.raw<
    | { kind: 'new'; parent: string }
    | { kind: 'missing'; name: string; folder: string }
    | { kind: 'create'; name: string; folder: string }
    | { kind: 'remove' }
    | null
  >(null);
  const close = () => (dialog = null);

  // The parent folder. A root keeps its separator.
  const parentOf = (folder: string) =>
    folder.replace(/[\\/][^\\/]*$/, '').replace(/^([A-Za-z]:)?$/, (_, drive) => `${drive ?? ''}/`);

  // A sample does not change.
  // svelte-ignore state_referenced_locally
  let list = $state.raw<LibraryList | null>(sample ?? null);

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
    if (!sample && ($switcherOpen || !loaded)) {
      loaded = true;
      untrack(() => void load());
    }
  });

  // A menu in a closed pane does not show.
  $effect(() => {
    if (!$panes.library) $switcherOpen = false;
  });
  onDestroy(() => switcherOpen.set(false));

  async function openFolder(folder: string, name: string, create: boolean): Promise<void> {
    try {
      await openLibrary(folder, create);
    } catch (error) {
      report(error);
      return;
    }
    showOpening(name);
  }

  function select(item: LibraryItem): void {
    if (item.state === 'open') return;
    // The default library belongs to the app, so it opens also when it is not found.
    if (item.state === 'notFound' && !item.isDefault) {
      dialog = { kind: 'missing', name: item.name, folder: item.folder };
    } else void openFolder(item.folder, item.name, false);
  }

  async function openChosen(): Promise<void> {
    try {
      const folder = await chooseFolder('', $t('libraries.chooseFolder'));
      if (!folder) return;
      const found = await inspectFolder(folder);
      if (found.isCurrent) return;
      if (found.kind === 'library' || found.folder === list?.default.folder) {
        await openFolder(found.folder, found.name, false);
      } else if (found.kind === 'noLibrary') {
        dialog = { kind: 'create', name: found.name, folder: found.folder };
      } else report({ code: 'not_found', detail: found.folder });
    } catch (error) {
      report(error);
    }
  }

  async function removeMissing(folder: string): Promise<void> {
    close();
    try {
      list = await removeLibrary(folder);
    } catch (error) {
      report(error);
    }
  }

  const items = $derived.by((): MenuItem[] => {
    const section = $t('libraries.section');
    const libraries = list ? [list.default, ...list.recent] : [];
    const commands: MenuItem[] = [
      {
        label: $t('libraries.new'),
        onselect: () => {
          if (list) dialog = { kind: 'new', parent: parentOf(list.current.folder) };
        },
      },
      { label: $t('libraries.open'), onselect: () => void openChosen() },
      { label: $t('libraries.show'), onselect: () => void showLibraryFolder().catch(report) },
      {
        label: $t('libraries.remove'),
        onselect: () => (dialog = { kind: 'remove' }),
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
          onselect: () => select(item),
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
    bind:open={
      () => (sample ? sampleOpen : $switcherOpen),
      (open) => (sample ? (sampleOpen = open) : ($switcherOpen = open))
    }
  />
</div>

{#if dialog?.kind === 'new'}
  <NewLibraryDialog parent={dialog.parent} onclose={close} />
{:else if dialog?.kind === 'remove'}
  <RemoveLibrariesDialog onclose={close} />
{:else if dialog?.kind === 'create'}
  {const chosen = $derived(dialog)}
  <ConfirmDialog
    title={$t('libraries.createTitle')}
    message={$t('libraries.createConfirm', { folder: isolateLtr(chosen.folder) })}
    confirmLabel={$t('libraries.create')}
    cancelLabel={$t('dialog.cancel')}
    variant="primary"
    onconfirm={() => {
      const { folder, name } = chosen;
      close();
      void openFolder(folder, name, true);
    }}
    oncancel={close}
  />
{:else if dialog?.kind === 'missing'}
  {const missing = $derived(dialog)}
  <Dialog width="confirm" role="alertdialog" aria-labelledby="{id}-missing" oncancel={close}>
    <h2 id="{id}-missing">{$t('libraries.missingTitle')}</h2>
    <p><bdi>{missing.name}</bdi></p>
    <p><bdi dir="ltr">{missing.folder}</bdi></p>
    <div class="actions">
      <Button variant="danger-quiet" onclick={() => removeMissing(missing.folder)}>
        {$t('libraries.removeTitle')}
      </Button>
      <Button data-autofocus onclick={close}>{$t('dialog.close')}</Button>
    </div>
  </Dialog>
{/if}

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
    text-overflow: ellipsis;
  }

  .switcher :global(.menu-root > button > svg) {
    flex: none;
  }

  /* The chevron takes the free space. A margin on the name would follow the direction of the name. */
  .switcher :global(.menu-root > button > svg:last-child) {
    margin-inline-start: auto;
  }
</style>
