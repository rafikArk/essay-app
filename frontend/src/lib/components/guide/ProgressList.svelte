<!-- The counts of one step (specs/006-guided-mode/contracts/screens.md "Guide tab content"). -->
<script lang="ts">
  import { formatNumber, language, t, type MessageKey } from '../../i18n';
  import type { ProgressLine } from '../../guide/types';
  import UiIcon from '../icons/UiIcon.svelte';

  let { lines, met = null }: { lines: readonly ProgressLine[]; met?: boolean | null } = $props();

  // `formatNumber` reads the language, so the values change with `$language`.
  const format = (values: ProgressLine['values'], _lang: string) =>
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, formatNumber(v)]));
</script>

{#if lines.length || met}
  <ul class="progress-list">
    {#each lines as line (line.key)}
      <li>{$t(line.key as MessageKey, format(line.values, $language))}</li>
    {/each}
    {#if met}
      <li class="met"><UiIcon name="check" />{$t('guide.state.met')}</li>
    {/if}
  </ul>
{/if}

<style>
  .progress-list {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-ui);
    font-variant-numeric: tabular-nums;
    line-height: var(--line-ui);
  }

  .met {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
</style>
