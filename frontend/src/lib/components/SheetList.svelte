<!-- The essays of the selected view, with filter, sort, and actions (FR-011 to FR-017). -->
<script lang="ts">
  import { tick } from 'svelte';
  import type { SheetSummary } from '../api';
  import { t } from '../i18n';
  import { dialogOpen, isModKey } from '../shortcuts';
  import LibrarySearch from '../search/LibrarySearch.svelte';
  import { closeSearch, openResult, openSearch, searchOpen } from '../stores/search';
  import { isolate } from '../text/isolate';
  import {
    filter,
    flattenGroups,
    groups,
    libraryEmpty,
    scope,
    setFilter,
    setSort,
    sort,
  } from '../stores/library';
  import { importing, startImport } from '../stores/import';
  import { duplicate, move, restore, star, trash } from '../stores/sheet';
  import { essayHidden, exportTarget } from '../stores/ui';
  import EmptyState from './EmptyState.svelte';
  import './field.css';
  import IconButton from './IconButton.svelte';
  import UiIcon from './icons/UiIcon.svelte';
  import Menu, { type MenuItem } from './Menu.svelte';
  import PaneHeader from './PaneHeader.svelte';
  import SheetRow from './SheetRow.svelte';

  let {
    sheets,
    openId,
    onopen,
    onnew,
    ondeleteforever,
  }: {
    sheets: SheetSummary[];
    openId?: number;
    onopen: (id: number) => void;
    onnew: () => void;
    ondeleteforever: (id: number) => void;
  } = $props();

  let pane: HTMLElement;
  let filterField = $state<HTMLInputElement>();
  let list = $state<HTMLUListElement>();

  // The list draws one page of rows, and more on scroll. All 1,000 rows are too slow (SC-006).
  const PAGE = 100;
  let limit = $state(PAGE);
  $effect(() => {
    void [$filter, $sort, $scope];
    limit = PAGE;
  });

  // The day of "today" and "Yesterday". Each new load of the list reads the clock again.
  const now = $derived.by(() => (void sheets, Date.now()));

  function filterKey(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !$filter) return;
    event.preventDefault();
    setFilter('');
  }

  // The button goes away with the empty state, so the focus goes to the field.
  function clearFilter(): void {
    filterField?.focus();
    void setFilter('');
  }

  function more(): void {
    if (list && list.scrollTop + 2 * list.clientHeight >= list.scrollHeight && limit < sheets.length) {
      limit += PAGE;
    }
  }

  function copyTitle(sheet: SheetSummary): void {
    const title = sheet.title && $t('sheet.copy', { title: sheet.title });
    // Go accepts 500 characters.
    void duplicate(sheet.id, Array.from(title).slice(0, 500).join(''));
  }

  /** Runs an action that can remove the row. The keyboard stays in the list. */
  async function keepFocus(sheet: SheetSummary, action: () => unknown): Promise<void> {
    const index = sheets.findIndex((row) => row.id === sheet.id);
    await action();
    await tick();
    const at = document.activeElement;
    if (at && at !== document.body && at.isConnected) return;
    const rows = pane.querySelectorAll<HTMLButtonElement>('.row');
    // With no row left, the pane header keeps the focus, so Mod-Z still undoes.
    const next = rows[Math.min(index, rows.length - 1)];
    (next ?? pane.querySelector('button'))?.focus();
  }

  async function rowKey(event: KeyboardEvent, sheet: SheetSummary): Promise<void> {
    if (event.key !== 'Delete' || event.repeat || dialogOpen()) return;
    event.preventDefault();
    if (sheet.trashed) return ondeleteforever(sheet.id);
    // The row goes away, so its focus does too.
    await keepFocus(sheet, async () => {
      (event.target as HTMLElement).blur();
      await trash(sheet.id);
    });
  }

  const places = $derived([
    { id: null, name: $t('library.top'), depth: 0 },
    ...flattenGroups($groups).map(({ group, depth }) => ({ id: group.id, name: group.name, depth })),
  ]);

  function actionsOf(sheet: SheetSummary): MenuItem[] {
    if (sheet.trashed) {
      return [
        { label: $t('trash.restore'), onselect: () => keepFocus(sheet, () => restore(sheet.id)) },
        { label: $t('trash.delete'), onselect: () => ondeleteforever(sheet.id), danger: true },
      ];
    }
    return [
      { label: $t('list.duplicate'), onselect: () => copyTitle(sheet) },
      {
        label: $t('export.command'),
        onselect: () => exportTarget.set({ id: sheet.id, title: sheet.title }),
      },
      ...places.map(
        (place): MenuItem => ({
          id: `move-${place.id}`,
          label: place.name,
          depth: place.depth,
          section: $t('list.move'),
          role: 'menuitemradio',
          checked: (sheet.groupId ?? null) === place.id,
          onselect: () => keepFocus(sheet, () => move(sheet.id, place.id)),
        }),
      ),
      {
        label: $t('list.trash'),
        icon: 'trash',
        danger: true,
        onselect: () => keepFocus(sheet, () => trash(sheet.id)),
      },
    ];
  }

  const title = $derived.by(() => {
    const at = $scope;
    if (at.kind !== 'group') return $t(`library.${at.kind}`);
    return $groups.find((group) => group.id === at.groupId)?.name ?? $t('list.label');
  });

  const sortItems = $derived<MenuItem[]>([
    ...(['updated', 'created', 'name'] as const).map(
      (field): MenuItem => ({
        label: $t(`list.sort.${field}`),
        section: $t('list.sort'),
        role: 'menuitemradio',
        checked: $sort.field === field,
        onselect: () => setSort({ ...$sort, field }),
      }),
    ),
    ...(['asc', 'desc'] as const).map(
      (order): MenuItem => ({
        label: $t(`list.order.${order}`),
        section: $t('list.order'),
        role: 'menuitemradio',
        checked: $sort.order === order,
        onselect: () => setSort({ ...$sort, order }),
      }),
    ),
  ]);

  function listKey(event: KeyboardEvent): void {
    if (!isModKey(event, 'f') || dialogOpen()) return;
    event.preventDefault();
    if ($searchOpen) return openSearch();
    filterField?.focus();
    filterField?.select();
  }

  // The focus goes back to the button that opens the search.
  async function leaveSearch(): Promise<void> {
    closeSearch();
    await tick();
    pane.querySelector<HTMLElement>('[data-search-open]')?.focus();
  }

  // A rebuild hides the essay text, so an open search must close (006 FR-029).
  $effect(() => {
    if (!$essayHidden || !$searchOpen) return;
    if (pane.contains(document.activeElement)) void leaveSearch();
    else closeSearch();
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Mod-F works from each control) -->
<nav
  bind:this={pane}
  class="sheet-list list-pane"
  data-tour={$searchOpen ? 'library-search' : undefined}
  aria-label={$t($searchOpen ? 'search.title' : 'list.label')}
  onkeydown={listKey}
>
  {#if $searchOpen}
    <LibrarySearch onopen={openResult} onclose={leaveSearch} />
  {:else}
    <PaneHeader {title}>
      <IconButton
        icon="search"
        label={$t('search.title')}
        shortcut="app.search"
        data-search-open
        aria-disabled={$essayHidden}
        onclick={openSearch}
      />
      <Menu icon="sort" label={$t('list.sort')} items={sortItems} />
      <IconButton
        icon="import"
        data-tour="import-button"
        label={$t('import.command')}
        shortcut="app.import"
        aria-busy={$importing}
        aria-disabled={$importing}
        onclick={startImport}
      />
      <IconButton
        icon="new-essay"
        data-tour="new-essay"
        label={$t('list.new')}
        shortcut="app.newEssay"
        onclick={onnew}
      />
    </PaneHeader>
    <div class="search-box">
      <UiIcon name="search" />
      <!-- With no text, the field takes the direction of the interface. -->
      <input
        bind:this={filterField}
        class="field filter"
        type="search"
        dir={$filter ? 'auto' : undefined}
        aria-label={$t('list.filter')}
        aria-keyshortcuts="Control+F"
        placeholder={$t('list.filter')}
        value={$filter}
        oninput={(event) => setFilter(event.currentTarget.value)}
        onkeydown={filterKey}
      />
    </div>
    {#if sheets.length === 0}
      {#if $libraryEmpty}
        <!-- The editor pane shows the message of the empty library. -->
        <p class="none">{$t('empty.library.list')}</p>
      {:else if $filter}
        <EmptyState
          icon="search"
          title={$t('empty.filter.title', { text: isolate($filter) })}
          reason={$t('empty.filter.reason')}
          action={{
            label: $t('empty.filter.action'),
            shortcut: 'library.clearFilter',
            onclick: clearFilter,
          }}
        />
      {:else if $scope.kind === 'starred'}
        <EmptyState
          icon="star"
          title={$t('empty.starred.title')}
          reason={$t('empty.starred.reason')}
        />
      {:else if $scope.kind === 'trash'}
        <EmptyState icon="trash" title={$t('empty.trash.title')} reason={$t('empty.trash.reason')} />
      {:else if $scope.kind === 'group'}
        <EmptyState
          title={$t('empty.group.title')}
          reason={$t('empty.group.reason')}
          action={{ label: $t('list.new'), shortcut: 'app.newEssay', onclick: onnew }}
        />
      {/if}
    {/if}
    <ul bind:this={list} onscroll={more}>
      {#each sheets.slice(0, limit) as sheet (sheet.id)}
        <SheetRow
          {sheet}
          {now}
          current={sheet.id === openId}
          date={$sort.field === 'created' ? sheet.createdAt : sheet.updatedAt}
          actions={actionsOf(sheet)}
          onopen={() => onopen(sheet.id)}
          onkeydown={(event) => rowKey(event, sheet)}
          onstar={() => star(sheet.id, !sheet.starred)}
        />
      {/each}
    </ul>
  {/if}
</nav>

<style>
  .sheet-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    min-block-size: 0;
    padding-block-end: var(--space-2);
    border-inline-end: 1px solid var(--color-separator);
    background: var(--color-surface-pane);
  }

  .none {
    color: var(--color-text-muted);
    text-align: center;
  }

  ul {
    overflow-y: auto;
    margin: 0;
    padding-block: 0;
    padding-inline: var(--space-2);
    list-style: none;
  }
</style>
