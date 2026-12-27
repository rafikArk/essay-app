<!-- The step of the guide in the status bar. It shows only when the guide is on (FR-010). -->
<script lang="ts">
  import { fromAction } from 'svelte/attachments';
  import { formatNumber, t } from '../../i18n';
  import { STEPS } from '../../guide/steps';
  import type { GuideState } from '../../api';
  import { keysOf } from '../../shortcuts';
  import { guide } from '../../stores/guide';
  import { methodPane, toggleGuideTab } from '../../stores/ui';
  import UiIcon from '../icons/UiIcon.svelte';
  import { tooltip } from '../Tooltip';

  // The gallery gives a sample, because it has no open essay.
  let { sample }: { sample?: GuideState } = $props();

  const state = $derived(sample ?? $guide);
  const step = $derived(state?.enabled ? STEPS[state.currentStep - 1] : undefined);
  const finished = $derived(state?.finishedAt != null);
  const text = $derived(
    !step
      ? ''
      : finished
        ? $t('guide.finished.mark')
        : $t('guide.stepOf', {
            n: formatNumber(step.n),
            total: formatNumber(STEPS.length),
            name: $t(`guide.step.${step.id}.name`),
          }),
  );
</script>

{#if step}
  <button
    data-tour="guide-step"
    type="button"
    class={['guide-step', { finished }]}
    aria-expanded={$methodPane.open && $methodPane.tab === 'guide'}
    aria-keyshortcuts={keysOf('app.guideTab')}
    onclick={toggleGuideTab}
    {@attach fromAction(tooltip, () => ({
      label: $t('shortcuts.guideTab'),
      keys: keysOf('app.guideTab'),
    }))}
  >
    <UiIcon name="guide" />
    {text}
  </button>
{/if}

<style>
  /* A quiet text button, as the word target button. */
  button {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    block-size: var(--size-status);
    padding-block: 0;
    padding-inline: var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
    font: inherit;
    white-space: nowrap;
  }

  button:hover {
    background: var(--color-fill-hover);
    color: var(--color-text);
  }

  button:active {
    background: var(--color-fill-pressed);
  }
</style>
