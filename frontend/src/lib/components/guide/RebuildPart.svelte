<!--
  The rebuild part of step 8: the days since step 7 (006 FR-030), and the earlier drafts
  (FR-028). Each row opens its read-only copy.
-->
<script lang="ts">
  import type { RebuildSummary } from '../../api';
  import { NUMBERS } from '../../guide/steps';
  import { daysSince } from '../../guide/progress';
  import { formatDate, formatNumber, language, t } from '../../i18n';
  import EmptyState from '../EmptyState.svelte';
  import '../listRow.css';

  let {
    rebuilds,
    step7DoneAt,
    onopen,
  }: {
    rebuilds: RebuildSummary[] | null;
    step7DoneAt: number | null;
    onopen: (id: number) => void;
  } = $props();

  const days = $derived(daysSince(step7DoneAt, Date.now()));
  // The formats read the language, so the values change with `$language`.
  const waited = (n: number, _lang: string) => ({
    step: formatNumber(7),
    n: formatNumber(n),
    days: formatNumber(NUMBERS.waitDays),
  });
  const date = (time: number, _lang: string) =>
    formatDate(time, { dateStyle: 'medium', timeStyle: 'short' });
  const words = (n: number, _lang: string) => ({ n: formatNumber(n) });
</script>

{#if days !== null}
  <p>{$t('guide.rebuild.daysSince', waited(days, $language))}</p>
{/if}
{#if rebuilds?.length}
  <div>
    <h4>{$t('guide.rebuild.drafts')}</h4>
    <ul aria-label={$t('guide.rebuild.drafts')}>
      {#each rebuilds as copy (copy.id)}
        <li class="list-row">
          <button type="button" class="row-main" onclick={() => onopen(copy.id)}>
            <span class="date">{date(copy.createdAt, $language)}</span>
            <span class="words">{$t('guide.rebuild.words', words(copy.wordCount, $language))}</span>
          </button>
        </li>
      {/each}
    </ul>
  </div>
{:else if rebuilds}
  <EmptyState icon="guide" title={$t('empty.rebuilds.title')} reason={$t('empty.rebuilds.reason')} />
{/if}

<style>
  h4,
  p,
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  h4,
  .words {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .date {
    flex: 1;
  }
</style>
