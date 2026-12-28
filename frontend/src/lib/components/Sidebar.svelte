<!-- The library pane: the fixed views and the nested groups (FR-009, FR-010, FR-012). -->
<script lang="ts">
  import {
    createGroup,
    moveGroup,
    previewGroupDelete,
    renameGroup,
    setGroupStyle,
    type Group,
    type GroupDeletePreview,
    type Scope,
  } from '../api';
  import { tick } from 'svelte';
  import { SvelteSet } from 'svelte/reactivity';
  import { fromAction } from 'svelte/attachments';
  import { formatNumber, t, type MessageKey } from '../i18n';
  import { dialogOpen, isModKey } from '../shortcuts';
  import {
    flattenGroups,
    groups,
    reload,
    report,
    scope,
    selectedGroupId,
    setScope,
  } from '../stores/library';
  import { removeGroup } from '../stores/sheet';
  import { restoreFocus, showPane } from '../stores/ui';
  import Button from './Button.svelte';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import { isolate } from '../text/isolate';
  import './field.css';
  import IconButton from './IconButton.svelte';
  import GroupIcon from './icons/GroupIcon.svelte';
  import { groupIcons } from './icons/groupIcons';
  import UiIcon from './icons/UiIcon.svelte';
  import LibrarySwitcher from './LibrarySwitcher.svelte';
  import './listRow.css';
  import Name from './Name.svelte';
  import PaneHeader from './PaneHeader.svelte';
  import Popover from './Popover.svelte';
  import { tooltip } from './Tooltip';

  // The same set as in internal/library/styles.go.
  const colors = [
    'none',
    'red',
    'orange',
    'yellow',
    'green',
    'teal',
    'blue',
    'purple',
    'gray',
  ] as const;
  const icons = Object.keys(groupIcons) as (keyof typeof groupIcons)[];
  const views = [
    { kind: 'all', key: 'library.all' },
    { kind: 'starred', key: 'library.starred' },
    { kind: 'trash', key: 'library.trash' },
  ] satisfies { kind: Scope['kind']; key: MessageKey }[];

  const colorOf = (color: string) => (color === 'none' ? 'inherit' : `var(--color-group-${color})`);

  // The group with open actions, its `⋯` button, and its row.
  let editing = $state.raw<{ id: number; opener: HTMLElement; row: HTMLElement } | null>(null);
  const edited = $derived($groups.find((group) => group.id === editing?.id));
  // Not undefined while the writer types the name of a new group. Null is the top level.
  let newParent = $state<number | null | undefined>(undefined);
  let doomed = $state.raw<{
    group: Group;
    preview: GroupDeletePreview;
    opener?: HTMLElement;
  } | null>(null);

  // The closed groups of this run. The app does not store them.
  const closed = new SvelteSet<number>();
  const parentOf = $derived(new Map($groups.map((group) => [group.id, group.parentId])));
  const parents = $derived(new Set(parentOf.values()));

  function hidden(id: number): boolean {
    for (let at = parentOf.get(id); at != null; at = parentOf.get(at)) {
      if (closed.has(at)) return true;
    }
    return false;
  }

  /** Opens a group and each group above it, so that a new or moved child shows. */
  function reveal(id: number | null): void {
    for (let at = id; at != null; at = parentOf.get(at) ?? null) closed.delete(at);
  }

  async function change(run: () => Promise<unknown>): Promise<void> {
    try {
      await run();
      await reload();
    } catch (error) {
      report(error);
    }
  }

  async function create(name: string): Promise<void> {
    const parent = newParent;
    newParent = undefined;
    if (parent === undefined) return;
    if (name.trim()) {
      reveal(parent);
      await change(async () => {
        const group = await createGroup(parent, name);
        await setScope({ kind: 'group', groupId: group.id });
      });
    }
    await refocus();
  }

  // The name field goes away, so the focus goes to the selected row.
  async function refocus(): Promise<void> {
    await tick();
    restoreFocus('library');
  }

  function cancelNew(): void {
    newParent = undefined;
    void refocus();
  }

  function toggle(id: number, opener: HTMLElement): void {
    const row = opener.closest<HTMLElement>('.list-row')!;
    editing = editing?.id === id ? null : { id, opener, row };
  }

  // The row goes to another place, so the panel closes and the focus goes with the row.
  async function move(id: number, value: string): Promise<void> {
    const parent = value ? Number(value) : null;
    const position = $groups.filter((group) => group.parentId === parent && group.id !== id).length;
    const opener = editing?.opener;
    editing = null;
    reveal(parent);
    await change(() => moveGroup(id, parent, position));
    await tick();
    opener?.focus();
  }

  async function askDelete(group: Group): Promise<void> {
    const opener = editing?.opener;
    try {
      const preview = await previewGroupDelete(group.id);
      opener?.focus();
      editing = null;
      doomed = { group, preview };
    } catch (error) {
      report(error);
    }
  }

  async function confirmDelete(): Promise<void> {
    const id = doomed!.group.id;
    doomed = null;
    await removeGroup(id);
    await tick();
    restoreFocus('library');
  }

  function keydown(event: KeyboardEvent): void {
    if (!isModKey(event, 'n', true) || dialogOpen()) return;
    event.preventDefault();
    showPane('library');
    newParent = selectedGroupId();
  }

  const focus = (node: HTMLElement) => node.focus();
</script>

<svelte:window onkeydown={keydown} />

<nav class="sidebar list-pane" aria-label={$t('library.label')}>
  <PaneHeader title={$t('library.label')}>
    <IconButton
      icon="new-group"
      label={$t('group.new')}
      shortcut="app.newGroup"
      onclick={() => (newParent = selectedGroupId())}
    />
  </PaneHeader>

  <div class="scroll-area">
    <ul>
      {#each views as view (view.kind)}
        <li class="list-row">
          <button
            type="button"
            class="row-main item"
            data-view={view.kind}
            aria-current={$scope.kind === view.kind}
            onclick={() => setScope({ kind: view.kind })}
          >
            {$t(view.key)}
          </button>
        </li>
      {/each}
    </ul>

    {#if newParent !== undefined}
      <form
        onsubmit={(event) => {
          event.preventDefault();
          void create(new FormData(event.currentTarget).get('name') as string);
        }}
      >
        <input
          class="field"
          name="name"
          dir="auto"
          maxlength="200"
          aria-label={$t('group.name')}
          placeholder={$t('group.name')}
          {@attach focus}
          onkeydown={(event) => event.key === 'Escape' && cancelNew()}
        />
      </form>
    {/if}

    <ul>
      {#each flattenGroups($groups) as { group, depth } (group.id)}
        {#if !hidden(group.id)}
          <li class="list-row" style:padding-inline-start="calc({depth} * var(--space-4))">
            {#if parents.has(group.id)}
              <button
                type="button"
                class="twisty"
                aria-label="{$t('group.subgroups')}: {group.name}"
                aria-expanded={!closed.has(group.id)}
                onclick={() => {
                  if (!closed.delete(group.id)) closed.add(group.id);
                }}
              >
                <UiIcon name={closed.has(group.id) ? 'chevron-end' : 'chevron-down'} />
              </button>
            {:else}
              <span class="twisty"></span>
            {/if}
            <button
              type="button"
              class="row-main item group"
              data-color={group.color}
              data-icon={group.icon}
              aria-current={$scope.kind === 'group' && $scope.groupId === group.id}
              onclick={() => setScope({ kind: 'group', groupId: group.id })}
              {@attach fromAction(tooltip, () => ({ label: group.name, onlyIfCut: true }))}
            >
              <span class="icon" style:color={colorOf(group.color)}>
                <GroupIcon name={group.icon} />
              </span>
              <Name text={group.name} />
            </button>
            <IconButton
              class="row-action more"
              icon="more"
              label="{$t('group.actions')}: {group.name}"
              aria-haspopup="dialog"
              aria-expanded={editing?.id === group.id}
              onclick={(event) => toggle(group.id, event.currentTarget as HTMLElement)}
            />
          </li>
        {/if}
      {/each}
    </ul>
  </div>

  {#if editing && edited}
    {#each [edited] as group (group.id)}
      <Popover
        opener={editing.opener}
        anchor={editing.row}
        side="inline-end"
        label="{$t('group.actions')}: {group.name}"
        onclose={() => (editing = null)}
      >
        <div class="actions">
          <label>
            {$t('group.rename')}
            <input
              class="field rename"
              dir="auto"
              maxlength="200"
              value={group.name}
              onchange={(event) => {
                const name = event.currentTarget.value;
                if (name.trim()) void change(() => renameGroup(group.id, name));
                else event.currentTarget.value = group.name;
              }}
            />
          </label>
          <label>
            {$t('group.move')}
            <select
              class="field parent"
              value={String(group.parentId ?? '')}
              onchange={(event) => move(group.id, event.currentTarget.value)}
            >
              <option value="">{$t('library.top')}</option>
              {#each flattenGroups($groups, group.id) as target (target.group.id)}
                <option value={String(target.group.id)}>
                  {'\u00a0\u00a0'.repeat(target.depth)}{target.group.name}
                </option>
              {/each}
            </select>
          </label>
          <div class="swatches" role="group" aria-label={$t('group.color')}>
            {#each colors as color (color)}
              <button
                type="button"
                class="swatch"
                data-color={color}
                style:color={colorOf(color)}
                aria-label={$t(`color.${color}`)}
                title={$t(`color.${color}`)}
                aria-pressed={group.color === color}
                onclick={() => change(() => setGroupStyle(group.id, color, group.icon))}
                >{color === 'none' ? '○' : '●'}</button
              >
            {/each}
          </div>
          <div class="swatches" role="group" aria-label={$t('group.icon')}>
            {#each icons as icon (icon)}
              <button
                type="button"
                class="swatch"
                data-icon={icon}
                aria-label={$t(`icon.${icon}`)}
                title={$t(`icon.${icon}`)}
                aria-pressed={group.icon === icon}
                onclick={() => change(() => setGroupStyle(group.id, group.color, icon))}
              >
                <GroupIcon name={icon} />
              </button>
            {/each}
          </div>
          <Button variant="danger-quiet" class="delete-group" onclick={() => askDelete(group)}>
            {$t('group.delete')}
          </Button>
        </div>
      </Popover>
    {/each}
  {/if}

  <LibrarySwitcher />
</nav>

{#if doomed}
  <ConfirmDialog
    title={$t('group.deleteTitle', { name: isolate(doomed.group.name) })}
    message={$t('group.deleteMessage', {
      subgroups: formatNumber(doomed.preview.subgroups),
      sheets: formatNumber(doomed.preview.sheets),
    })}
    confirmLabel={$t('group.delete')}
    cancelLabel={$t('dialog.cancel')}
    onconfirm={confirmDelete}
    oncancel={() => (doomed = null)}
  />
{/if}

<style>
  .sidebar {
    display: flex;
    flex-direction: column;
    min-block-size: 0;
    border-inline-end: 1px solid var(--color-separator);
    background: var(--color-surface-sidebar);
  }

  .scroll-area {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-3);
    min-block-size: 0;
    overflow-y: auto;
    padding: var(--space-2);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .twisty {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    inline-size: var(--size-target-min);
    block-size: var(--size-target-min);
    padding: 0;
    border: 0;
    border-radius: var(--radius-small);
    background: none;
    color: var(--color-text-muted);
  }

  .twisty:active {
    background: var(--color-fill-pressed);
  }

  /* The chevron column already gives space before the icon. */
  .list-row > .group {
    padding-inline-start: var(--space-1);
  }

  .icon {
    display: flex;
    flex: none;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    inline-size: calc(var(--space-12) * 6);
  }

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .swatches {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  .swatch {
    display: flex;
    align-items: center;
    justify-content: center;
    min-inline-size: var(--size-target-min);
    min-block-size: var(--size-target-min);
    padding: var(--space-1);
    border: 1px solid var(--color-border-control);
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
  }

  .swatch:hover {
    background: var(--color-fill-hover);
  }

  .swatch:active {
    background: var(--color-fill-pressed);
  }

  .swatch[aria-pressed='true'] {
    border-color: var(--color-selected-bar);
    background: var(--color-selected);
  }
</style>
