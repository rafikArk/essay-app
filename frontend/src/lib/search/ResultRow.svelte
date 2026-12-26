<!-- One essay of the library search: its name, its group, and its matching places (FR-029). -->
<script lang="ts">
  import BidiText from '../components/BidiText.svelte';
  import '../components/listRow.css';
  import Name from '../components/Name.svelte';
  import { formatNumber, language, t } from '../i18n';
  import type { Place, SearchResult } from '../stores/search';
  import { snippetOf } from './snippet';

  let {
    result,
    opened,
    onopen,
  }: {
    result: SearchResult;
    opened: Place | null;
    onopen: (place: Place) => void;
  } = $props();

  const name = $derived(result.sheet.title.trim() || result.sheet.topic.trim());
  const plural = $derived(new Intl.PluralRules($language));
  const more = $derived(result.morePlaces);
  const rows = $derived(result.places.map((place) => ({ place, snippet: snippetOf(place) })));
</script>

<li class="result">
  <div class="head">
    <span class="name"><Name text={name || $t('list.untitled')} /></span>
    <span class="group"><Name text={result.groupName || $t('library.top')} /></span>
  </div>
  <ul>
    {#each rows as { place, snippet }}
      <li class="list-row">
        <button
          type="button"
          class="row-main place"
          aria-current={place === opened ? 'true' : undefined}
          onclick={() => onopen(place)}
        >
          <span class="label">{$t(`search.place.${place.kind === 'block' ? 'text' : place.kind}`)}</span>
          <span
            class="snippet cut-name"
            lang={snippet.lang}
            dir={snippet.lang === 'ar' ? 'rtl' : 'ltr'}
            ><BidiText text={snippet.text} lang={snippet.lang} mark={snippet.mark} clamped /></span
          >
        </button>
      </li>
    {/each}
  </ul>
  {#if more}
    <p class="more">{$t(`search.more.count.${plural.select(more)}`, { count: formatNumber(more) })}</p>
  {/if}
</li>

<style>
  .result {
    padding-block: var(--space-2);
  }

  .result + :global(.result) {
    border-block-start: 1px solid var(--color-separator);
  }

  .head {
    display: flex;
    gap: var(--space-2);
    align-items: baseline;
    justify-content: space-between;
    padding-inline: var(--space-2);
  }

  .head > span {
    min-inline-size: 0;
  }

  .name {
    font-weight: 700;
  }

  /* A long essay name must not hide the group name. */
  .head > .group {
    flex: none;
    max-inline-size: calc(var(--space-16) + var(--space-4));
  }

  .group,
  .label,
  .more {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .list-row > .row-main {
    flex-direction: column;
    gap: 0;
    align-items: stretch;
  }

  .snippet {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .more {
    margin: 0;
    padding-inline: var(--space-2);
  }
</style>
