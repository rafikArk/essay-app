<!-- The guide of the open essay (specs/006-guided-mode/contracts/screens.md "Guide tab content"). -->
<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import { t, type MessageKey } from '../../i18n';
  import {
    focusTopic,
    goToBlock,
    linkToItem,
    reorderSentences,
    rewriteSentence,
    setAside,
    writeItem,
  } from '../../guide/tools';
  import { STEPS } from '../../guide/steps';
  import {
    back,
    forward,
    markDone,
    markNotDone,
    open,
    restart,
    skip,
    turnOff,
    turnOn,
  } from '../../guide/transitions';
  import type { StepState } from '../../guide/types';
  import {
    changeGuide,
    guide,
    guideReadOnly,
    openDraft,
    rebuilds,
    startRebuild,
    tryParagraph,
    trySentence,
  } from '../../stores/guide';
  import { report } from '../../stores/library';
  import { guideProgress } from '../../stores/guideProgress';
  import { settings, updateSettings } from '../../stores/settings';
  import { current } from '../../stores/sheet';
  import { closeMethodPane, essayHidden, openOutline, targetPopover } from '../../stores/ui';
  import Button from '../Button.svelte';
  import ConfirmDialog from '../ConfirmDialog.svelte';
  import Dialog from '../Dialog.svelte';
  import EmptyState from '../EmptyState.svelte';
  import Menu, { type MenuItem } from '../Menu.svelte';
  import PaneHeader from '../PaneHeader.svelte';
  import ProgressRows from './ProgressRows.svelte';
  import ReadingListField from './ReadingListField.svelte';
  import RebuildPart from './RebuildPart.svelte';
  import StepList from './StepList.svelte';
  import StepView from './StepView.svelte';

  let { editor }: { editor?: Editor } = $props();

  let root: HTMLDivElement;

  const met = $derived(STEPS.map((step) => $guideProgress?.[step.id].met ?? null));
  const step = $derived($guide ? STEPS[$guide.currentStep - 1] : undefined);
  // The note shows once for the app (FR-013, plan D5). The menu opens it again.
  let introAsked = $state(false);
  const introOpen = $derived(
    introAsked || Boolean($guide?.enabled && $settings && !$settings.guideIntroSeen),
  );
  const introId = $props.id();
  function closeIntro(): void {
    introAsked = false;
    if (!$settings?.guideIntroSeen) void updateSettings({ guideIntroSeen: true }).catch(report);
  }

  let restarting = $state(false);

  const menu = $derived<MenuItem[]>([
    {
      label: $t('guide.action.turnOff'),
      disabled: $guideReadOnly || !$guide?.enabled,
      onselect: () => void changeGuide(turnOff),
    },
    {
      label: $t('guide.action.restart'),
      disabled: $guideReadOnly || !$guide?.enabled,
      onselect: () => (restarting = true),
    },
    { label: $t('guide.intro.title'), onselect: () => (introAsked = true) },
    // Hiding the pane changes no essay data (FR-010).
    { label: $t('guide.action.hide'), onselect: closeMethodPane },
  ]);

  const tool = (label: MessageKey, disabled: boolean, onclick: () => void) => ({
    label,
    disabled,
    onclick,
  });
  /** The buttons of the step. The rebuild of step 8 has its own button. */
  const tools = $derived.by(() => {
    if (!step) return [];
    const label = `guide.step.${step.id}.tool` as MessageKey;
    const view = editor;
    const readOnly = $guideReadOnly;
    // During a rebuild, the topic field and the essay text are hidden (FR-029).
    const hidden = $essayHidden;
    switch (step.tool) {
      case 'topicField':
        return [tool(label, readOnly || hidden, focusTopic)];
      case 'targetPopover':
        return [tool(label, readOnly, () => targetPopover.set(true))];
      case 'readingListField':
        return [
          tool(label, false, () => root.querySelector<HTMLElement>('.reading-list textarea')?.focus()),
        ];
      case 'outlineTab':
        return [tool(label, false, () => openOutline())];
      case 'writeFromItem': {
        const next = $guideProgress?.draft.items?.[0];
        return [tool(label, readOnly || hidden || !view || !next, () => writeItem(view!, next!.id))];
      }
      case 'shortParagraph': {
        const next = $guideProgress?.edit.items?.[0];
        return [tool(label, hidden || !view || !next, () => goToBlock(view!, next!.id))];
      }
      case 'rewriteOrReorder':
        return [
          tool(label, readOnly || hidden || !view, () => rewriteSentence(view!)),
          tool('guide.step.rewrite.toolReorder', readOnly || hidden || !view, () => reorderSentences(view!)),
        ];
      case 'trial': {
        // One trial at a time (FR-032).
        const off = readOnly || hidden || !view || Boolean($guide!.trial);
        return [
          tool(label, off, () => void trySentence(view!)),
          tool('guide.step.finished.toolParagraph', off, () => void tryParagraph(view!)),
        ];
      }
      default:
        return [];
    }
  });
  /** Step 8 can start a rebuild, and a later one. In the outline phase it has no start. */
  const rebuild = $derived.by(() => {
    if (step?.id !== 'rebuild' || $guide?.rebuildPhase === 'outline') return undefined;
    const view = editor;
    return {
      again:
        Boolean($rebuilds?.length) ||
        $guide!.rebuildPhase === 'place' ||
        $guide!.stepStates[step.n - 1] === 'd',
      disabled: $guideReadOnly || !view,
      onstart: () => void startRebuild(view!),
    };
  });
  /** Step 8 after the new outline: the writer places each old paragraph (FR-031). */
  const placing = $derived(step?.id === 'rebuild' && $guide?.rebuildPhase === 'place');
  const placeActions = $derived.by(() => {
    const view = editor;
    const disabled = $guideReadOnly || !view;
    return [
      { label: 'guide.rebuild.link' as const, disabled, onclick: (id: string) => linkToItem(view!, id) },
      { label: 'guide.rebuild.setAside' as const, disabled, onclick: (id: string) => setAside(view!, id) },
    ];
  });
  const advice = $derived(
    step ? [...step.advice, ...($guideProgress?.[step.id].advice ?? [])] : [],
  );

  // `Alt+PageUp` and `Alt+PageDown` open the step before and after, with no state change.
  function keydown(event: KeyboardEvent): void {
    if (!event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
    const move = { PageUp: back, PageDown: forward }[event.key];
    if (!move || !$guide?.enabled) return;
    event.preventDefault();
    void changeGuide(move);
  }
</script>

<!-- A copy shows the old outline, so the part does not show during the new outline. -->
{#snippet rebuildPart()}
  <RebuildPart
    rebuilds={$rebuilds}
    step7DoneAt={$guide!.step7DoneAt ?? null}
    onopen={(id) => void openDraft(id)}
  />
{/snippet}

{#snippet readingField()}
  <ReadingListField
    value={$guide!.readingList}
    lang={$current!.lang}
    readOnly={$guideReadOnly}
  />
{/snippet}

<!-- Step 5 goes to the outline item, and writes nothing. Step 6 goes to the paragraph. -->
{#snippet rows()}
  {#if !$essayHidden && (step?.id === 'draft' || step?.id === 'edit' || placing)}
    <ProgressRows
      label="guide.list.{step!.id as 'draft' | 'edit' | 'rebuild'}"
      actions={placing ? placeActions : undefined}
      items={$guideProgress?.[step!.id].items ?? []}
      lang={$current!.lang}
      onopen={(id) => {
        if (step!.id === 'draft') openOutline(id);
        else if (editor) goToBlock(editor, id);
      }}
    />
  {/if}
{/snippet}

<!-- The keys come from the controls inside. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="guide-tab" bind:this={root} onkeydown={keydown}>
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
        progress={$guideProgress?.[step.id]}
        list={rows}
        {tools}
        {advice}
        {rebuild}
        children={step.id === 'rebuild' && !$essayHidden ? rebuildPart : undefined}
        field={step.id === 'reading' ? readingField : undefined}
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
  {#if restarting}
    <ConfirmDialog
      title={$t('guide.action.restart')}
      message={$t('guide.restart.message')}
      confirmLabel={$t('guide.action.restart')}
      cancelLabel={$t('dialog.cancel')}
      variant="primary"
      oncancel={() => (restarting = false)}
      onconfirm={() => {
        restarting = false;
        void changeGuide(restart);
      }}
    />
  {/if}
  {#if introOpen}
    <Dialog width="confirm" aria-labelledby={introId} oncancel={closeIntro}>
      <h2 id={introId}>{$t('guide.intro.title')}</h2>
      <ul>
        {#each ['1', '2', '3', '4', '5'] as const as n (n)}
          <li>{$t(`guide.intro.${n}`)}</li>
        {/each}
      </ul>
      <div class="actions">
        <Button variant="primary" data-autofocus onclick={closeIntro}>
          {$t('guide.intro.close')}
        </Button>
      </div>
    </Dialog>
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

  ul {
    padding-inline-start: var(--space-4);
  }
</style>
