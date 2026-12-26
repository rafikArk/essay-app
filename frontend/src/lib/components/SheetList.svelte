<!-- The essays of the selected view, with filter, sort, and actions (FR-011 to FR-017). -->
<script lang="ts">
  import { tick } from 'svelte';
  import type { SheetSummary, Sort } from '../api';
  import { t } from '../i18n';
  import { dialogOpen, isModKey } from '../shortcuts';
  import { filter, flattenGroups, groups, scope, setFilter, setSort, sort } from '../stores/library';
  import { duplicate, move, restore, star, trash } from '../stores/sheet';
  import BidiText from './BidiText.svelte';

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

  // The essay with open actions.
  let editing = $state<number | null>(null);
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

  async function rowKey(event: KeyboardEvent, sheet: SheetSummary): Promise<void> {
    if (event.key !== 'Delete' || event.repeat || dialogOpen()) return;
    event.preventDefault();
    if (sheet.trashed) return ondeleteforever(sheet.id);
    const index = sheets.findIndex((row) => row.id === sheet.id);
    await trash(sheet.id);
    await tick();
    // The keyboard stays in the list.
    const rows = list.querySelectorAll<HTMLButtonElement>('.row');
    rows[Math.min(index, rows.length - 1)]?.focus();
  }

  function listKey(event: KeyboardEvent): void {
    if (!isModKey(event, 'f') || dialogOpen()) return;
    event.preventDefault();
    filterField.focus();
    filterField.select();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Mod-F works from each control) -->
<nav class="sheet-list" aria-label={$t('list.label')} onkeydown={listKey}>
  <button type="button" class="new" aria-keyshortcuts="Control+N" onclick={onnew}>
    {$t('list.new')}
  </button>
  <input
    bind:this={filterField}
    class="filter"
    type="search"
    dir="auto"
    aria-label={$t('list.filter')}
    aria-keyshortcuts="Control+F"
    placeholder={$t('list.filter')}
    value={$filter}
    oninput={(event) => setFilter(event.currentTarget.value)}
  />
  <div class="sort">
    <select
      class="field"
      aria-label={$t('list.sort')}
      value={$sort.field}
      onchange={(event) =>
        setSort({ ...$sort, field: event.currentTarget.value as Sort['field'] })}
    >
      <option value="updated">{$t('list.sort.updated')}</option>
      <option value="created">{$t('list.sort.created')}</option>
      <option value="name">{$t('list.sort.name')}</option>
    </select>
    <select
      class="order"
      aria-label={$t('list.order')}
      value={$sort.order}
      onchange={(event) =>
        setSort({ ...$sort, order: event.currentTarget.value as Sort['order'] })}
    >
      <option value="asc">{$t('list.order.asc')}</option>
      <option value="desc">{$t('list.order.desc')}</option>
    </select>
  </div>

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
            <button
              type="button"
              class="more"
              aria-label={$t('list.actions')}
              aria-expanded={editing === sheet.id}
              onclick={() => (editing = editing === sheet.id ? null : sheet.id)}>⋯</button
            >
          </div>
        </div>

        {#if editing === sheet.id}
          <div class="actions">
            {#if sheet.trashed}
              <button type="button" class="restore" onclick={() => restore(sheet.id)}>
                {$t('trash.restore')}
              </button>
              <button type="button" class="delete danger" onclick={() => ondeleteforever(sheet.id)}>
                {$t('trash.delete')}
              </button>
            {:else}
              <label>
                {$t('list.move')}
                <select
                  class="target"
                  value={String(sheet.groupId ?? '')}
                  onchange={(event) => {
                    const { value } = event.currentTarget;
                    void move(sheet.id, value ? Number(value) : null);
                  }}
                >
                  <option value="">{$t('library.top')}</option>
                  {#each flattenGroups($groups) as { group, depth } (group.id)}
                    <option value={String(group.id)}>
                      {'\u00a0\u00a0'.repeat(depth)}{group.name}
                    </option>
                  {/each}
                </select>
              </label>
              <button type="button" class="duplicate" onclick={() => copyTitle(sheet)}>
                {$t('list.duplicate')}
              </button>
              <button type="button" class="trash" onclick={() => trash(sheet.id)}>
                {$t('list.trash')}
              </button>
            {/if}
          </div>
        {/if}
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
    padding: var(--space-2);
    border-inline-end: 1px solid var(--color-separator);
    background: var(--color-surface-pane);
  }

  .sort,
  .line {
    display: flex;
    gap: var(--space-1);
  }

  .sort select {
    flex: 1;
    min-inline-size: 0;
  }

  .none {
    color: var(--color-text-muted);
    text-align: center;
  }

  ul {
    overflow-y: auto;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* The list clips an outside focus ring. */
  ul :focus-visible {
    outline-offset: calc(-1 * var(--focus-ring-width));
  }

  .row,
  .star,
  .more {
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

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding: var(--space-2);
  }

  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    inline-size: 100%;
  }

  .danger {
    color: var(--color-danger);
  }
</style>
