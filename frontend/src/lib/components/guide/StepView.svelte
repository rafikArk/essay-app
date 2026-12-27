<!-- The current step and its actions (specs/006-guided-mode/contracts/screens.md). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { stepText } from '../../guide/stepText';
  import { formatNumber, language, t, type MessageKey } from '../../i18n';
  import { NUMBERS } from '../../guide/steps';
  import type { AdviceId, StepId, StepProgress, StepState } from '../../guide/types';
  import UiIcon from '../icons/UiIcon.svelte';
  import Button from '../Button.svelte';
  import ConfirmDialog from '../ConfirmDialog.svelte';
  import ProgressList from './ProgressList.svelte';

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
    /** The counts and the finish condition that come from the essay (US2). */
    progress?: StepProgress;
    /** The list of the step, under the texts (US2). */
    list?: Snippet;
    /** The buttons that go to the tool of the step (FR-015). */
    tools?: { label: MessageKey; disabled: boolean; onclick: () => void }[];
    /** The advice that applies now (FR-014). */
    advice?: readonly AdviceId[];
    /** The field of the step, under "What to do". */
    field?: Snippet;
    /** The parts of the step, between the texts and the actions. */
    children?: Snippet;
    /** The start of a rebuild on step 8. A dialog asks first. */
    rebuild?: { again: boolean; disabled: boolean; onstart: () => void };
    /** The finished test of step 9: the question, the two steps after "Clearly better", and the mark. */
    finish?: {
      question: boolean;
      better: boolean;
      disabled: boolean;
      onanswer: (clearlyBetter: boolean) => void;
      onstep: (n: 6 | 7) => void;
      done: boolean;
      onremove: () => void;
    };
  }

  let {
    n,
    id,
    state: stepState,
    readOnly = false,
    wordTarget,
    onmarkdone,
    onmarknotdone,
    onskip,
    onback,
    progress,
    list,
    tools = [],
    advice = [],
    field,
    children,
    rebuild,
    finish,
  }: Props = $props();

  const heading = $props.id();
  let asking = $state(false);

  const text = $derived(stepText(id, wordTarget));
  // `formatNumber` reads the language, so the values change with `$language`.
  const format = (_lang: string) =>
    Object.fromEntries(Object.entries(text.values).map(([k, v]) => [k, formatNumber(v)]));
  const values = $derived(format($language));
  const limits = (_lang: string) => ({
    max: formatNumber(NUMBERS.items.max),
    limit: formatNumber(NUMBERS.subOutlineAbove),
  });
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
    <!-- The text of step 2 already gives its two numbers. -->
    <ProgressList lines={id === 'length' ? [] : (progress?.lines ?? [])} met={progress?.met} />
  </div>
  <div>
    <h4>{$t('guide.label.done')}</h4>
    <p>{$t(text.done, values)}</p>
  </div>
  {#if finish?.done}
    <div class="mark">
      <p class="finished">
        <UiIcon name="check" />
        {$t('guide.finished.mark')}
      </p>
      <Button aria-disabled={finish.disabled} onclick={() => !finish.disabled && finish.onremove()}>
        {$t('guide.finished.remove')}
      </Button>
    </div>
  {/if}
  {@render list?.()}
  {@render children?.()}
  {#if tools.length}
    <div class="actions">
      {#each tools as tool (tool.label)}
        <Button aria-disabled={tool.disabled} onclick={() => !tool.disabled && tool.onclick()}>
          {$t(tool.label)}
        </Button>
      {/each}
    </div>
  {/if}
  {#if rebuild}
    <div class="actions">
      <Button aria-disabled={rebuild.disabled} onclick={() => (asking = !rebuild.disabled)}>
        {$t(rebuild.again ? 'guide.rebuild.again' : 'guide.step.rebuild.tool')}
      </Button>
    </div>
  {/if}
  {#if finish?.question}
    <div>
      <p>{$t('guide.trial.question')}</p>
      <div class="actions answers">
        {#each [true, false] as better (better)}
          <Button
            aria-disabled={finish.disabled}
            onclick={() => !finish.disabled && finish.onanswer(better)}
          >
            {$t(better ? 'guide.trial.better' : 'guide.trial.notBetter')}
          </Button>
        {/each}
      </div>
    </div>
  {:else if finish?.better}
    <div class="actions">
      {#each [{ to: 6, step: 'edit' }, { to: 7, step: 'rewrite' }] as const as item (item.to)}
        <Button
          aria-disabled={finish.disabled}
          onclick={() => !finish.disabled && finish.onstep(item.to)}
        >
          {$t('guide.stepHeading', { n: item.to, name: $t(`guide.step.${item.step}.name`) })}
        </Button>
      {/each}
    </div>
  {/if}
  {#if advice.length}
    <div class="advice">
      <UiIcon name="info" />
      <div>
        {#each advice as item (item)}
          <p>{$t(`guide.advice.${item}`, limits($language))}</p>
        {/each}
      </div>
    </div>
  {/if}
  <div class="actions">
    {#if stepState === 'n'}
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
  {#if asking && rebuild}
    <ConfirmDialog
      title={$t('guide.rebuild.start.title')}
      message={$t('guide.rebuild.start.message')}
      confirmLabel={$t('guide.rebuild.start.title')}
      cancelLabel={$t('dialog.cancel')}
      variant="primary"
      oncancel={() => (asking = false)}
      onconfirm={() => {
        asking = false;
        rebuild.onstart();
      }}
    />
  {/if}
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

  .mark {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
  }

  .finished {
    display: flex;
    align-items: center;
    gap: var(--space-1);
  }

  .advice {
    display: flex;
    gap: var(--space-2);
    color: var(--color-text-muted);
  }

  .advice p {
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  .answers {
    margin-block-start: var(--space-2);
  }

  /* The pane is narrow: a long label takes two lines. */
  .actions :global(button),
  .mark :global(button) {
    block-size: auto;
    min-block-size: var(--size-control);
    max-inline-size: 100%;
    padding-block: var(--space-1);
    white-space: normal;
  }
</style>
