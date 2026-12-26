<!-- The current step and its actions (specs/006-guided-mode/contracts/screens.md). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { stepText } from '../../guide/stepText';
  import { formatNumber, language, t } from '../../i18n';
  import type { StepId, StepState } from '../../guide/types';
  import Button from '../Button.svelte';

  interface Props {
    n: number;
    id: StepId;
    state: StepState;
    readOnly?: boolean;
    wordTarget: number | null;
    onmarkdone: () => void;
    onmarknotdone: () => void;
    onskip: () => void;
    onback: () => void;
    /** The field of the step, under "What to do". */
    field?: Snippet;
    /** The parts of the step, between the texts and the actions. */
    children?: Snippet;
  }

  let {
    n,
    id,
    state,
    readOnly = false,
    wordTarget,
    onmarkdone,
    onmarknotdone,
    onskip,
    onback,
    field,
    children,
  }: Props = $props();

  const heading = $props.id();

  const text = $derived(stepText(id, wordTarget));
  // `formatNumber` reads the language, so the values change with `$language`.
  const format = (_lang: string) =>
    Object.fromEntries(Object.entries(text.values).map(([k, v]) => [k, formatNumber(v)]));
  const values = $derived(format($language));
</script>

<section class="step-view" aria-labelledby={heading}>
  <h3 id={heading}>{$t('guide.stepHeading', { n, name: $t(`guide.step.${id}.name`) })}</h3>
  <div>
    <h4>{$t('guide.label.goal')}</h4>
    <p>{$t(text.goal, values)}</p>
  </div>
  <div>
    <h4>{$t('guide.label.do')}</h4>
    <ul>
      {#each text.actions as action (action)}
        <li>{$t(action, values)}</li>
      {/each}
    </ul>
    {@render field?.()}
  </div>
  <div>
    <h4>{$t('guide.label.numbers')}</h4>
    <p>{$t(text.numbers, values)}</p>
  </div>
  <div>
    <h4>{$t('guide.label.done')}</h4>
    <p>{$t(text.done, values)}</p>
  </div>
  {@render children?.()}
  <div class="actions">
    {#if state === 'n'}
      <Button variant="primary" aria-disabled={readOnly} onclick={onmarkdone}>
        {$t('guide.action.markDone')}
      </Button>
    {:else}
      <Button aria-disabled={readOnly} onclick={onmarknotdone}>
        {$t('guide.action.markNotDone')}
      </Button>
    {/if}
    <Button aria-disabled={readOnly} onclick={onskip}>{$t('guide.action.skip')}</Button>
    <Button aria-disabled={readOnly || n === 1} onclick={onback}>{$t('guide.action.back')}</Button>
  </div>
</section>

<style>
  .step-view {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--space-3);
    padding-block: var(--space-3);
    padding-inline: var(--space-4);
  }

  h3,
  h4,
  p,
  ul {
    margin: 0;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  h4 {
    font-size: var(--text-caption);
    color: var(--color-text-muted);
    line-height: var(--line-caption);
  }

  ul {
    padding-inline-start: var(--space-4);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
