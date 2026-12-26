<!-- The guide of the open essay (specs/006-guided-mode/contracts/screens.md "Guide tab content"). -->
<script lang="ts">
  import { t } from '../../i18n';
  import { STEPS } from '../../guide/steps';
  import {
    back,
    forward,
    markDone,
    markNotDone,
    open,
    skip,
    turnOff,
    turnOn,
  } from '../../guide/transitions';
  import type { StepState } from '../../guide/types';
  import { changeGuide, guide, guideReadOnly } from '../../stores/guide';
  import { guideProgress } from '../../stores/guideProgress';
  import { current } from '../../stores/sheet';
  import { closeMethodPane } from '../../stores/ui';
  import EmptyState from '../EmptyState.svelte';
  import Menu, { type MenuItem } from '../Menu.svelte';
  import PaneHeader from '../PaneHeader.svelte';
  import StepList from './StepList.svelte';
  import StepView from './StepView.svelte';

  const met = $derived(STEPS.map((step) => $guideProgress?.[step.id].met ?? null));
  const step = $derived($guide ? STEPS[$guide.currentStep - 1] : undefined);
  const menu = $derived<MenuItem[]>([
    {
      label: $t('guide.action.turnOff'),
      disabled: $guideReadOnly || !$guide?.enabled,
      onselect: () => void changeGuide(turnOff),
    },
    // Hiding the pane changes no essay data (FR-010).
    { label: $t('guide.action.hide'), onselect: closeMethodPane },
  ]);

  // `Alt+PageUp` and `Alt+PageDown` open the step before and after, with no state change.
  function keydown(event: KeyboardEvent): void {
    if (!event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
    const move = { PageUp: back, PageDown: forward }[event.key];
    if (!move || !$guide?.enabled) return;
    event.preventDefault();
    void changeGuide(move);
  }
</script>

<!-- The keys come from the controls inside. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="guide-tab" onkeydown={keydown}>
  <PaneHeader title={$t('guide.title')}>
    <Menu label={$t('guide.menu')} items={menu} />
  </PaneHeader>
  {#if $guide?.enabled && step}
    <div class="body">
      <StepList
        states={$guide.stepStates}
        current={$guide.currentStep}
        {met}
        readOnly={$guideReadOnly}
        onopen={(n) => void changeGuide((state) => open(state, n))}
      />
      <StepView
        n={step.n}
        id={step.id}
        state={$guide.stepStates[step.n - 1] as StepState}
        readOnly={$guideReadOnly}
        wordTarget={$current?.wordTarget ?? null}
        onmarkdone={() => void changeGuide(markDone)}
        onmarknotdone={() => void changeGuide((state) => markNotDone(state, state.currentStep))}
        onskip={() => void changeGuide(skip)}
        onback={() => void changeGuide(back)}
      />
    </div>
  {:else if $guide}
    <EmptyState
      icon="guide"
      title={$t('empty.guide.title')}
      reason={$t('empty.guide.reason')}
      action={$guideReadOnly
        ? undefined
        : {
            label: $t('empty.guide.action'),
            shortcut: 'app.guide',
            onclick: () => void changeGuide(turnOn),
          }}
    />
  {/if}
</div>

<style>
  .guide-tab {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-block-size: 0;
  }

  /* The list and the step scroll together. */
  .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    overflow-y: auto;
    min-block-size: 0;
    padding-block-start: var(--space-1);
  }
</style>
