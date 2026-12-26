<!-- The nine steps with their states (FR-012). The arrows move between the rows (FR-037). -->
<script lang="ts">
  import { t } from '../../i18n';
  import { STEPS } from '../../guide/steps';
  import type { StepState } from '../../guide/types';
  import StepRow from './StepRow.svelte';

  interface Props {
    /** One state for each step, as in the guide state. */
    states: string;
    current: number;
    /** The condition of each step, in step order. */
    met?: (boolean | null)[];
    readOnly?: boolean;
    onopen: (n: number) => void;
  }

  let { states, current, met = [], readOnly = false, onopen }: Props = $props();

  let list = $state<HTMLOListElement>();
  // The row with the focus. Tab comes back to the current row.
  let focused = $state<number | null>(null);
  const tabStop = $derived(focused ?? current);

  function move(event: KeyboardEvent, n: number): void {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!step || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
    event.preventDefault();
    list?.querySelectorAll('button')[n - 1 + step]?.focus();
  }

  function focusout(event: FocusEvent): void {
    if (!list?.contains(event.relatedTarget as Node | null)) focused = null;
  }
</script>

<ol class="step-list list-pane" aria-label={$t('guide.steps')} bind:this={list} onfocusout={focusout}>
  {#each STEPS as step (step.n)}
    <li>
      <StepRow
        n={step.n}
        id={step.id}
        state={states[step.n - 1] as StepState}
        met={met[step.n - 1] ?? null}
        current={step.n === current}
        {readOnly}
        tabindex={step.n === tabStop ? 0 : -1}
        onopen={() => onopen(step.n)}
        onfocus={() => (focused = step.n)}
        onkeydown={(event) => move(event, step.n)}
      />
    </li>
  {/each}
</ol>

<style>
  .step-list {
    display: flex;
    flex: none;
    flex-direction: column;
    margin: 0;
    padding-block: 0;
    padding-inline: var(--space-2);
    list-style: none;
  }
</style>
