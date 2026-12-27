<!-- The step and its main count on the other tabs (006 contracts/screens.md). -->
<script lang="ts">
  import { STEPS } from '../../guide/steps';
  import { formatNumber, language, t, type MessageKey } from '../../i18n';
  import { guide } from '../../stores/guide';
  import { guideProgress } from '../../stores/guideProgress';
  import Button from '../Button.svelte';

  let { onopen }: { onopen: () => void } = $props();

  const step = $derived($guide ? STEPS[$guide.currentStep - 1] : undefined);
  const progress = $derived(step ? $guideProgress?.[step.id] : undefined);
  const line = $derived(progress?.lines[0]);
  // `formatNumber` reads the language, so the values change with `$language`.
  const format = (values: Record<string, number>, _lang: string) =>
    Object.fromEntries(Object.entries(values).map(([k, v]) => [k, formatNumber(v)]));
</script>

{#if step}
  <div class="guide-strip">
    <p class="text">
      <span>
        {$t('guide.stepHeading', { n: step.n, name: $t(`guide.step.${step.id}.name`) })}
      </span>
      {#if line}
        <span class="count">{$t(line.key as MessageKey, format(line.values, $language))}</span>
      {:else if progress?.met}
        <span class="count">{$t('guide.state.met')}</span>
      {/if}
    </p>
    <Button variant="link" onclick={onopen}>{$t('guide.title')}</Button>
  </div>
{/if}

<style>
  .guide-strip {
    display: flex;
    flex: none;
    gap: var(--space-2);
    align-items: center;
    padding-block: var(--space-2);
    padding-inline: var(--space-4);
    border-block-end: 1px solid var(--color-separator);
  }

  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
    margin: 0;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .count {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    line-height: var(--line-caption);
  }
</style>
