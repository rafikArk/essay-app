<!-- The two paragraphs of a trial (specs/006-guided-mode/contracts/screens.md). -->
<script lang="ts">
  import { t } from '../../i18n';
  import type { EssayLang } from '../../text/bidi';
  import BidiText from '../BidiText.svelte';
  import Button from '../Button.svelte';

  interface Props {
    original: string;
    trial: string;
    /** The essay language. It gives the direction of the two texts. */
    lang: EssayLang;
    readOnly?: boolean;
    onkeep: (which: 'original' | 'trial') => void;
  }

  let { original, trial, lang, readOnly = false, onkeep }: Props = $props();

  const blocks = $derived([
    { label: 'guide.trial.original' as const, text: original },
    { label: 'guide.trial.label' as const, text: trial },
  ]);
</script>

<div class="trial-compare">
  {#each blocks as block (block.label)}
    <figure>
      <figcaption>{$t(block.label)}</figcaption>
      <blockquote {lang} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <BidiText text={block.text} {lang} />
      </blockquote>
    </figure>
  {/each}
  <div class="actions">
    {#each ['original', 'trial'] as const as which (which)}
      <Button aria-disabled={readOnly} onclick={() => !readOnly && onkeep(which)}>
        {$t(which === 'original' ? 'guide.trial.keepOriginal' : 'guide.trial.keepTrial')}
      </Button>
    {/each}
  </div>
</div>

<style>
  .trial-compare {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }

  figure,
  blockquote {
    margin: 0;
  }

  figcaption {
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  blockquote {
    padding-block: var(--space-1);
    padding-inline-start: var(--space-2);
    border-inline-start: 1px solid var(--color-separator);
    font-size: var(--text-ui);
    line-height: var(--line-ui);
    overflow-wrap: break-word;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }

  /* The pane is narrow: a long label takes two lines. */
  .actions :global(button) {
    block-size: auto;
    min-block-size: var(--size-control);
    max-inline-size: 100%;
    padding-block: var(--space-1);
    white-space: normal;
  }
</style>
