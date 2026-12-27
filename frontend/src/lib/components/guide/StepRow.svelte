<!-- One step of the step list (specs/006-guided-mode/contracts/screens.md "Guide tab content"). -->
<script lang="ts">
  import { t } from '../../i18n';
  import type { StepId, StepState } from '../../guide/types';
  import UiIcon from '../icons/UiIcon.svelte';
  import '../listRow.css';

  interface Props {
    n: number;
    id: StepId;
    state: StepState;
    /** Null when the step has no condition that the app can read. */
    met?: boolean | null;
    current?: boolean;
    readOnly?: boolean;
    tabindex?: number;
    onopen?: () => void;
    onfocus?: () => void;
    onkeydown?: (event: KeyboardEvent) => void;
  }

  let {
    n,
    id,
    state,
    met = null,
    current = false,
    readOnly = false,
    tabindex = 0,
    onopen,
    onfocus,
    onkeydown,
  }: Props = $props();

  const name = $derived($t(`guide.step.${id}.name`));
  // A not-started step can be met. A done step can stop to be met (FR-012).
  const note = $derived(
    state === 'n' && met === true
      ? $t('guide.state.met')
      : state === 'd' && met === false
        ? $t('guide.state.noLongerMet')
        : null,
  );
  const label = $derived(
    [`${n}. ${name}`, $t(`guide.state.${state}`), note].filter(Boolean).join(', '),
  );

  function keydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.ctrlKey && !event.altKey && !event.metaKey) {
      // The key of a button also clicks it.
      event.preventDefault();
      if (!readOnly) onopen?.();
      return;
    }
    onkeydown?.(event);
  }
</script>

<div class="step-row list-row">
  <button
    type="button"
    class="row-main"
    aria-current={current || undefined}
    aria-disabled={readOnly || undefined}
    aria-label={label}
    {tabindex}
    onclick={readOnly ? undefined : onopen}
    {onfocus}
    onkeydown={keydown}
  >
    <span class="number"><bdi>{n}</bdi></span>
    <span class="name">{name}</span>
    {#if note}<span class="note">{note}</span>{/if}
    <span class="mark">
      {#if state === 'd'}<UiIcon name="check" />{:else if state === 's'}<UiIcon name="skip" />{/if}
    </span>
  </button>
</div>

<style>
  .number {
    flex: none;
    min-inline-size: var(--space-4);
    color: var(--color-text-muted);
  }

  /* No minimum of 0: a word of the name must not go under the note. */
  .name {
    flex: 1;
  }

  .note {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
    text-align: end;
  }

  /* The marks stay in one column. */
  .mark {
    display: inline-flex;
    flex: none;
    inline-size: var(--space-4);
  }
</style>
