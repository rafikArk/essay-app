<!-- The essays of the selected view, with filter, sort, and actions (FR-011 to FR-017). -->
<script lang="ts">
  import { tick } from 'svelte';
  import type { SheetSummary } from '../api';
  import { t } from '../i18n';
  import { dialogOpen, isModKey } from '../shortcuts';
  import { filter, flattenGroups, groups, scope, setFilter, setSort, sort } from '../stores/library';
  import { duplicate, move, restore, star, trash } from '../stores/sheet';
  import BidiText from './BidiText.svelte';
  import './field.css';
  import IconButton from './IconButton.svelte';
  import Menu, { type MenuItem } from './Menu.svelte';
  import PaneHeader from './PaneHeader.svelte';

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

  const nameOf = (sheet: SheetSummary) => sheet.title.trim() || sheet.topic.trim();

  let filterField: HTMLInputElement;
  let list: HTMLUListElement;

  // The list draws one page of rows, and more on scroll. All 1,000 rows are too slow (SC-006).
  const PAGE = 100;
  let limit = $state(PAGE);
  $effect(() => {
    void [$filter, $sort, $scope];
    limit = PAGE;
  });

  function more(): void {
    if (list.scrollTop + 2 * list.clientHeight >= list.scrollHeight && limit < sheets.length) {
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
    const rows = list.querySelectorAll<HTMLButtonElement>('.row');
    rows[Math.min(index, rows.length - 1)]?.focus();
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
    filterField.focus();
    filterField.select();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Mod-F works from each control) -->
<nav class="sheet-list list-pane" aria-label={$t('list.label')} onkeydown={listKey}>
  <PaneHeader {title}>
    <Menu icon="sort" label={$t('list.sort')} items={sortItems} />
    <IconButton icon="new-essay" label={$t('list.new')} shortcut="app.newEssay" onclick={onnew} />
  </PaneHeader>
  <input
    bind:this={filterField}
    class="field filter"
    type="search"
    dir="auto"
    aria-label={$t('list.filter')}
    aria-keyshortcuts="Control+F"
    placeholder={$t('list.filter')}
    value={$filter}
    oninput={(event) => setFilter(event.currentTarget.value)}
  />
  {#if sheets.length === 0}
    <p class="none">{$t($filter ? 'list.noMatch' : 'list.empty')}</p>
  {/if}
  <ul bind:this={list} onscroll={more}>
    {#each sheets.slice(0, limit) as sheet (sheet.id)}
      <li data-sheet={sheet.id}>
        <div class="line">
          <button
            type="button"
            class="row"
            aria-current={sheet.id === openId}
            onclick={() => onopen(sheet.id)}
            onkeydown={(event) => rowKey(event, sheet)}
          >
            {#if nameOf(sheet) || sheet.excerpt.trim()}
              <span class="name" lang={sheet.lang} dir={sheet.lang === 'ar' ? 'rtl' : 'ltr'}>
                <BidiText text={nameOf(sheet) || sheet.excerpt} lang={sheet.lang} />
              </span>
            {:else}
              <span class="name">{$t('list.untitled')}</span>
            {/if}
            {#if nameOf(sheet) && sheet.excerpt.trim()}
              <span class="excerpt" lang={sheet.lang} dir={sheet.lang === 'ar' ? 'rtl' : 'ltr'}>
                <BidiText text={sheet.excerpt} lang={sheet.lang} />
              </span>
            {/if}
          </button>
          <div class="buttons">
            {#if !sheet.trashed}
              <button
                type="button"
                class="star"
                aria-label={$t('list.star')}
                title={$t('list.star')}
                aria-pressed={sheet.starred}
                onclick={() => star(sheet.id, !sheet.starred)}>{sheet.starred ? '★' : '☆'}</button
              >
            {/if}
            <Menu label={$t('list.actions')} items={actionsOf(sheet)} />
          </div>
        </div>
      </li>
    {/each}
  </ul>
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

  .filter {
    flex: none;
    inline-size: auto;
    margin-inline: var(--space-2);
  }

  .line {
    display: flex;
    gap: var(--space-1);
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

  /* The list clips an outside focus ring. */
  ul :focus-visible {
    outline-offset: calc(-1 * var(--focus-ring-width));
  }

  .row,
  .star {
    border: 0;
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
  }

  .row {
    flex: 1;
    min-inline-size: 0;
    padding: var(--space-2);
    text-align: start;
  }

  .row[aria-current='true'] {
    background: var(--color-selected);
  }

  .buttons {
    display: flex;
    flex-direction: column;
  }

  .name,
  .excerpt {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .name {
    font-weight: 700;
  }

  .excerpt {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }
</style>
