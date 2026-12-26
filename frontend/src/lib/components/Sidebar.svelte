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

  // The group with open actions.
  let editing = $state<number | null>(null);
  // Not undefined while the writer types the name of a new group. Null is the top level.
  let newParent = $state<number | null | undefined>(undefined);
  let doomed = $state.raw<{ group: Group; preview: GroupDeletePreview } | null>(null);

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

  function move(id: number, value: string): void {
    const parent = value ? Number(value) : null;
    const position = $groups.filter((group) => group.parentId === parent && group.id !== id).length;
    void change(() => moveGroup(id, parent, position));
  }

  async function askDelete(group: Group): Promise<void> {
    try {
      doomed = { group, preview: await previewGroupDelete(group.id) };
    } catch (error) {
      report(error);
    }
  }

  function confirmDelete(): void {
    const id = doomed!.group.id;
    doomed = null;
    editing = null;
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
            aria-expanded={editing === group.id}
            onclick={() => (editing = editing === group.id ? null : group.id)}>⋯</button
          >
        </div>

        {#if editing === group.id}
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
        {/if}
      </li>
    {/each}
  </ul>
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
    oncancel={() => (doomed = null)}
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
    padding: var(--space-2);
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
