<!-- The tour control of the top bar (007 contracts/tour-ui.md "Places"). With a saved position,
     it asks the writer to resume or to start again. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../components/Button.svelte';
  import IconButton from '../components/IconButton.svelte';
  import Popover from '../components/Popover.svelte';
  import { formatNumber, t } from '../i18n';
  import { start, startChoice, type StartChoice } from './tour';

  type Resume = Extract<StartChoice, { kind: 'resume' }>;

  /** The gallery opens the popover with this position. */
  let { sample }: { sample?: Resume } = $props();

  let wrap: HTMLElement | undefined = $state();
  let resume: Resume | null = $state(untrack(() => sample ?? null));

  const button = () => wrap!.querySelector('button')!;

  // The exit of the tour puts the focus back on this button.
  function run(stepId?: string): void {
    resume = null;
    button().focus();
    void start(stepId);
  }

  function press(): void {
    const choice = startChoice();
    if (choice.kind === 'resume') resume = choice;
    else run();
  }
</script>

<span class="tour-control" bind:this={wrap}>
  <IconButton icon="tour" label={$t('tour.button')} data-tour="tour-button" onclick={press} />
</span>

{#if resume && wrap}
  <Popover opener={button()} label={$t('tour.button')} onclose={() => (resume = null)}>
    <div class="choices">
      <Button variant="primary" onclick={() => run(resume!.stepId)}>
        {$t('tour.resume', {
          number: formatNumber(resume.number),
          total: formatNumber(resume.total),
        })}
      </Button>
      <Button onclick={() => run()}>{$t('tour.startAgain')}</Button>
    </div>
  </Popover>
{/if}

<style>
  .tour-control {
    display: contents;
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
</style>
