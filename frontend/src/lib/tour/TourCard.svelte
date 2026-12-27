<!-- The card of one tour step (007 contracts/tour-ui.md "Card content"). The layer gives the
     texts and places the card. -->
<script lang="ts">
  import BidiText from '../components/BidiText.svelte';
  import Button from '../components/Button.svelte';
  import { formatNumber, language, t, type Lang } from '../i18n';
  import { keySlots } from './keySlots';
  import { sections, type TourSection } from './steps';

  interface Props {
    section: TourSection;
    /** The place of the step, from 1. */
    number: number;
    total: number;
    title: string;
    /** It can hold `{key:<id>}` slots and a `{folder}` slot. */
    body: string;
    /** The folder of the demo sample files. */
    folder?: string;
    /** The tour layer names itself with these two ids (FR-011). */
    titleId: string;
    bodyId: string;
    onnext: () => void;
    onback: () => void;
    onskip: () => void;
    onexit: () => void;
    onfinish: () => void;
    onlanguage: (lang: Lang) => void;
    /** The gallery shows cards that must not take the focus. */
    takesFocus?: boolean;
  }

  let {
    section,
    number,
    total,
    title,
    body,
    folder = '',
    titleId,
    bodyId,
    onnext,
    onback,
    onskip,
    onexit,
    onfinish,
    onlanguage,
    takesFocus = true,
  }: Props = $props();

  let card: HTMLElement;

  const last = $derived(number === total);
  const parts = $derived(keySlots(body, folder));
  // WebKitGTK drops the spaces at element edges in a description. So it is one text node.
  const description = $derived(
    parts
      .map((part) => ('keys' in part ? part.keys : 'path' in part ? part.path : part.text))
      .join(''),
  );
  const other = $derived<Lang>($language === 'ar' ? 'en' : 'ar');

  // Each step takes the focus (FR-011). A change of the language keeps it on the toggle.
  $effect(() => {
    void number;
    if (takesFocus) card.querySelector<HTMLElement>('[data-autofocus]')!.focus();
  });
</script>

<div class="tour-card" bind:this={card}>
  <p class="position">
    {$t('tour.position', {
      section: $t(`tour.section.${section}`),
      number: formatNumber(number),
      total: formatNumber(total),
    })}
  </p>
  <h2 class="title" id={titleId}><BidiText text={title} lang={$language} /></h2>
  <p class="body" id={bodyId}>
    {#each parts as part}{#if 'keys' in part}<bdi class="keys" dir="ltr">{part.keys}</bdi
        >{:else if 'path' in part}<bdi dir="ltr">{part.path}</bdi
        >{:else}<BidiText text={part.text} lang={$language} />{/if}{/each}
  </p>
  <p class="description" id="{bodyId}-text" hidden>{description}</p>
  <div class="actions">
    {#if number > 1}
      <Button onclick={onback}>{$t('tour.back')}</Button>
    {/if}
    {#if section !== sections.at(-1)}
      <Button variant="link" onclick={onskip}>{$t('tour.skipSection')}</Button>
    {/if}
    <Button variant="primary" class="forward" data-autofocus onclick={last ? onfinish : onnext}>
      {$t(last ? 'tour.finish' : 'tour.next')}
    </Button>
  </div>
  <div class="footer">
    <Button variant="link" onclick={onexit}>{$t('tour.exit')}</Button>
    <Button variant="link" lang={other} onclick={() => onlanguage(other)}>
      {$t('tour.language')}
    </Button>
  </div>
</div>

<style>
  .tour-card {
    box-sizing: border-box;
    inline-size: var(--size-tour-card);
    max-inline-size: calc(100% - 2 * var(--space-4));
    padding: var(--space-4);
    border-radius: var(--radius-large);
    background: var(--color-surface-raised);
    color: var(--color-text);
    box-shadow: var(--shadow-raised);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
    overflow-wrap: anywhere;
  }

  .position {
    margin: 0;
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .title,
  .body {
    margin-block: var(--space-2) 0;
    font-size: var(--text-body);
    line-height: var(--line-body);
  }

  .title {
    font-weight: 700;
  }

  .keys {
    color: var(--color-text-muted);
  }

  .actions,
  .footer {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    align-items: center;
    margin-block-start: var(--space-4);
  }

  .actions :global(.forward) {
    margin-inline-start: auto;
  }

  .footer {
    justify-content: space-between;
    margin-block-start: var(--space-3);
    padding-block-start: var(--space-2);
    border-block-start: 1px solid var(--color-separator);
  }
</style>
