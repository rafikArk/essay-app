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
  import { showPane } from '../stores/ui';
  import ConfirmDialog from './ConfirmDialog.svelte';
  import GroupIcon from './icons/GroupIcon.svelte';
  import { groupIcons } from './icons/groupIcons';
  import Popover from './Popover.svelte';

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
    if (parent === undefined || !name.trim()) return;
    await change(async () => {
      const group = await createGroup(parent, name);
      await setScope({ kind: 'group', groupId: group.id });
    });
  }

  function toggle(id: number, opener: HTMLElement): void {
    const row = opener.parentElement!;
    editing = editing?.id === id ? null : { id, opener, row };
  }

  // The row goes to another place, so the panel closes and the focus goes with the row.
  async function move(id: number, value: string): Promise<void> {
    const parent = value ? Number(value) : null;
    const position = $groups.filter((group) => group.parentId === parent && group.id !== id).length;
    const opener = editing?.opener;
    editing = null;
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
      doomed = { group, preview, opener };
    } catch (error) {
      report(error);
    }
  }

  async function cancelDelete(): Promise<void> {
    const opener = doomed?.opener;
    doomed = null;
    await tick();
    opener?.focus();
  }

  function confirmDelete(): void {
    const id = doomed!.group.id;
    doomed = null;
    void removeGroup(id);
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

<nav class="sidebar" aria-label={$t('library.label')}>
  <ul>
    {#each views as view (view.kind)}
      <li>
        <button
          type="button"
          class="item"
          data-view={view.kind}
          aria-current={$scope.kind === view.kind}
          onclick={() => setScope({ kind: view.kind })}
        >
          {$t(view.key)}
        </button>
      </li>
    {/each}
  </ul>

  <button
    type="button"
    class="new"
    aria-keyshortcuts="Control+Shift+N"
    onclick={() => (newParent = selectedGroupId())}
  >
    {$t('group.new')}
  </button>
  {#if newParent !== undefined}
    <form
      onsubmit={(event) => {
        event.preventDefault();
        void create(new FormData(event.currentTarget).get('name') as string);
      }}
    >
      <input
        name="name"
        dir="auto"
        maxlength="200"
        aria-label={$t('group.name')}
        placeholder={$t('group.name')}
        {@attach focus}
        onkeydown={(event) => event.key === 'Escape' && (newParent = undefined)}
      />
    </form>
  {/if}

  <ul>
    {#each flattenGroups($groups) as { group, depth } (group.id)}
      <li style:padding-inline-start="calc({depth} * var(--space-4))">
        <div class="line">
          <button
            type="button"
            class="item group"
            data-color={group.color}
            data-icon={group.icon}
            aria-current={$scope.kind === 'group' && $scope.groupId === group.id}
            onclick={() => setScope({ kind: 'group', groupId: group.id })}
          >
            <span class="icon" style:color={colorOf(group.color)}>
              <GroupIcon name={group.icon} />
            </span>
            <bdi>{group.name}</bdi>
          </button>
          <button
            type="button"
            class="more"
            aria-label="{$t('group.actions')}: {group.name}"
            aria-haspopup="dialog"
            aria-expanded={editing?.id === group.id}
            onclick={(event) => toggle(group.id, event.currentTarget)}>⋯</button
          >
        </div>
      </li>
    {/each}
  </ul>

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
              class="rename"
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
              class="parent"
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
          <button type="button" class="danger" onclick={() => askDelete(group)}>
            {$t('group.delete')}
          </button>
        </div>
      </Popover>
    {/each}
  {/if}
</nav>

{#if doomed}
  <ConfirmDialog
    title={$t('group.deleteTitle', { name: doomed.group.name })}
    message={$t('group.deleteMessage', {
      subgroups: formatNumber(doomed.preview.subgroups),
      sheets: formatNumber(doomed.preview.sheets),
    })}
    confirmLabel={$t('group.delete')}
    cancelLabel={$t('dialog.cancel')}
    onconfirm={confirmDelete}
    oncancel={cancelDelete}
  />
{/if}

<style>
  .sidebar {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-block-size: 0;
    overflow-y: auto;
    padding: var(--space-2);
    border-inline-end: 1px solid var(--color-separator);
    background: var(--color-surface-sidebar);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .line {
    display: flex;
    gap: var(--space-1);
  }

  .item,
  .more {
    padding: var(--space-1) var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
    text-align: start;
  }

  .item {
    display: flex;
    flex: 1;
    gap: var(--space-2);
    align-items: center;
    inline-size: 100%;
    min-inline-size: 0;
  }

  .item[aria-current='true'],
  .swatch[aria-pressed='true'] {
    background: var(--color-selected);
  }

  .icon {
    display: flex;
  }

  bdi {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .actions {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    inline-size: calc(var(--space-12) * 5);
  }

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  input,
  select {
    inline-size: 100%;
    min-inline-size: 0;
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
    min-inline-size: 24px;
    min-block-size: 24px;
    padding: var(--space-1);
    border: 1px solid var(--color-border-control);
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
  }

  .danger {
    color: var(--color-danger);
  }
</style>
