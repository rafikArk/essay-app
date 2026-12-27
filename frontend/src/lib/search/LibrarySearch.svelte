<!-- "Search all essays" in the sheet list pane: the field, a status line, and the results (003 R20). -->
<script lang="ts">
  import { tick } from 'svelte';
  import '../components/field.css';
  import EmptyState from '../components/EmptyState.svelte';
  import IconButton from '../components/IconButton.svelte';
  import UiIcon from '../components/icons/UiIcon.svelte';
  import PaneHeader from '../components/PaneHeader.svelte';
  import { formatNumber, language, t } from '../i18n';
  import {
    openedPlace,
    query,
    response,
    searchFocus,
    searching,
    searchLibrary,
    type Place,
    type SearchResult,
  } from '../stores/search';
  import ResultRow from './ResultRow.svelte';

  let {
    onopen,
    onclose,
  }: {
    onopen: (result: SearchResult, place: Place) => void;
    onclose: () => void;
  } = $props();

  let field: HTMLInputElement;
  let list = $state<HTMLUListElement>();

  $effect(() => {
    void $searchFocus;
    // The pane of the field can still be hidden.
    void tick().then(() => {
      field.focus();
      field.select();
    });
  });

  // The first answer also waits for the index job. A fast answer shows no message.
  let late = $state(false);
  const waiting = $derived($searching && !$response);
  $effect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => (late = true), 200);
    return () => {
      clearTimeout(timer);
      late = false;
    };
  });

  const plural = $derived(new Intl.PluralRules($language));
  const status = $derived.by(() => {
    if (late) return $t('search.preparing');
    if (!$response || !$response.total) return '';
    const { results, total } = $response;
    if (results.length < total) {
      return $t('search.cut', { shown: formatNumber(results.length), total: formatNumber(total) });
    }
    return $t(`search.essays.count.${plural.select(total)}`, { count: formatNumber(total) });
  });

  const places = () => Array.from(list?.querySelectorAll<HTMLButtonElement>('.place') ?? []);

  function clear(): void {
    field.focus();
    void searchLibrary('');
  }

  function fieldKey(event: KeyboardEvent): void {
    // An input method uses these keys.
    if (event.isComposing) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      places()[0]?.focus();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      if ($query) clear();
      else onclose();
    }
  }

  function listKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      field.focus();
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const all = places();
    const next = all.indexOf(event.target as HTMLButtonElement) + step;
    if (next < 0) field.focus();
    else all[next]?.focus();
  }

  function open(result: SearchResult, place: Place): void {
    openedPlace.set(place);
    onopen(result, place);
  }
</script>

<PaneHeader title={$t('search.title')}>
  <IconButton icon="close" label={$t('search.close')} onclick={onclose} />
</PaneHeader>
<div class="search-box">
  <UiIcon name="search" />
  <!-- With no text, the field takes the direction of the interface. -->
  <input
    bind:this={field}
    class="field"
    type="search"
    dir={$query ? 'auto' : undefined}
    aria-label={$t('search.title')}
    value={$query}
    oninput={(event) => searchLibrary(event.currentTarget.value)}
    onkeydown={fieldKey}
  />
</div>
<p class="status" role="status">{status}</p>
{#if !$query.trim()}
  <EmptyState icon="search" title={$t('empty.search.title')} reason={$t('empty.search.reason')} />
{:else if $response && !$response.total}
  <EmptyState
    icon="search"
    title={$t('empty.searchNone.title')}
    reason={$t('empty.searchNone.reason')}
    action={{ label: $t('empty.searchNone.action'), shortcut: 'search.clear', onclick: clear }}
  />
{:else if $response}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions (the arrows move between the rows) -->
  <ul bind:this={list} class="results" onkeydown={listKey}>
    {#each $response.results as result (result.sheet.id)}
      <ResultRow {result} opened={$openedPlace} onopen={(place) => open(result, place)} />
    {/each}
  </ul>
{/if}

<style>
  .status {
    flex: none;
    margin: 0;
    padding-inline: var(--space-4);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .status:empty {
    position: absolute;
  }

  .results {
    overflow-y: auto;
    margin: 0;
    padding-block: 0;
    padding-inline: var(--space-2);
    list-style: none;
  }
</style>
