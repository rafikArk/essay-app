<!-- The word target of an essay, and the progress (FR-014 to FR-016). -->
<script lang="ts">
  import type { MetaPatch } from '../../api';
  import { formatNumber, t } from '../../i18n';
  import { draftTarget, parseTarget } from '../../method/goals';
  import Button from '../Button.svelte';
  import '../field.css';
  import UiIcon from '../icons/UiIcon.svelte';
  import Popover from '../Popover.svelte';

  let {
    opener,
    target,
    words,
    readOnly,
    onchange,
    onclose,
  }: {
    opener: HTMLElement;
    /** Null when the essay has no target. */
    target: number | null;
    /** The word count of the essay. */
    words: number;
    readOnly: boolean;
    onchange: (patch: MetaPatch) => void;
    onclose: () => void;
  } = $props();

  const id = $props.id();
  let input: HTMLInputElement;
  // The field shows the target that was there when the popover opened.
  // svelte-ignore state_referenced_locally
  let text = $state(target === null ? '' : formatNumber(target));
  let refused = $state(false);

  function set(event: SubmitEvent): void {
    event.preventDefault();
    if (readOnly) return;
    const value = parseTarget(text);
    refused = value === null;
    if (value === null) return input.focus();
    text = formatNumber(value);
    onchange({ wordTarget: value });
  }

  function remove(): void {
    text = '';
    refused = false;
    onchange({ clearWordTarget: true });
    // The button goes away, so the focus goes to the field.
    input.focus();
  }

  const progress = (goal: number) => ({ words: formatNumber(words), target: formatNumber(goal) });
</script>

<Popover {opener} label={$t('target.title')} {onclose}>
  <form onsubmit={set}>
    <label>
      {$t('target.title')}
      <input
        class="field"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        readonly={readOnly}
        aria-invalid={refused}
        aria-describedby={refused ? `${id}-refused` : undefined}
        bind:this={input}
        bind:value={text}
        oninput={() => (refused = false)}
      />
    </label>
    {#if refused}
      <p class="refused" id="{id}-refused" role="alert">
        <UiIcon name="error" />
        {$t('target.refused')}
      </p>
    {/if}
    <div class="actions">
      {#if target !== null}
        <Button class="remove" disabled={readOnly} onclick={remove}>{$t('target.remove')}</Button>
      {/if}
      <Button variant="primary" type="submit" disabled={readOnly}>{$t('target.apply')}</Button>
    </div>
  </form>
  {#if target !== null}
    <p>{$t('target.draftLine', { count: formatNumber(draftTarget(target)) })}</p>
    <p class="progress">{$t('target.final', progress(target))}</p>
    <p class="progress">{$t('target.draft', progress(draftTarget(target)))}</p>
  {/if}
</Popover>

<style>
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
    margin-block-start: var(--space-2);
  }

  p {
    margin-block: var(--space-2) 0;
  }

  .progress {
    margin-block-start: var(--space-1);
    color: var(--color-text-muted);
  }

  .refused {
    display: flex;
    gap: var(--space-2);
    align-items: flex-start;
    max-inline-size: calc(var(--space-12) * 6);
    color: var(--color-danger);
  }
</style>
