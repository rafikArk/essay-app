<!-- The current step and its actions (specs/006-guided-mode/contracts/screens.md). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { t } from '../../i18n';
  import type { StepId, StepState } from '../../guide/types';
  import Button from '../Button.svelte';

  interface Props {
    n: number;
    id: StepId;
    state: StepState;
    readOnly?: boolean;
    onmarkdone: () => void;
    onmarknotdone: () => void;
    onskip: () => void;
    onback: () => void;
    /** The parts of the step, between the heading and the actions. */
    children?: Snippet;
  }

  let {
    n,
    id,
    state,
    readOnly = false,
    onmarkdone,
    onmarknotdone,
    onskip,
    onback,
    children,
  }: Props = $props();

  const heading = $props.id();
</script>

<section class="step-view" aria-labelledby={heading}>
  <h3 id={heading}>{$t('guide.stepHeading', { n, name: $t(`guide.step.${id}.name`) })}</h3>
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

  h3 {
    margin: 0;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
