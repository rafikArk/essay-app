<!-- The rows of the step that still need work: an excerpt and "Go to" (contracts/screens.md). -->
<script lang="ts">
  import { formatNumber, language, t, type MessageKey } from '../../i18n';
  import type { ProgressItem } from '../../guide/types';
  import type { EssayLang } from '../../text/bidi';
  import BidiText from '../BidiText.svelte';
  import Button from '../Button.svelte';
  import '../listRow.css';

  interface Props {
    label: MessageKey;
    items: readonly ProgressItem[];
    /** The language of the essay. The excerpts follow its direction (FR-035). */
    lang: EssayLang;
    onopen: (id: string) => void;
    /** The buttons under each row. */
    actions?: { label: MessageKey; disabled: boolean; onclick: (id: string) => void }[];
    readOnly?: boolean;
  }

  let { label, items, lang, onopen, actions = [], readOnly = false }: Props = $props();

  const MAX_ROWS = 50;
  const shown = $derived(items.slice(0, MAX_ROWS));
  // `formatNumber` reads the language, so the value changes with `$language`.
  const more = (n: number, _lang: string) => ({ n: formatNumber(n) });
</script>

{#if items.length}
  <div class="progress-rows">
    <ul aria-label={$t(label)}>
      {#each shown as item (item.id)}
        <li>
          <div class="list-row">
            <button
              type="button"
              class="row-main"
              aria-disabled={readOnly || undefined}
              onclick={() => !readOnly && onopen(item.id)}
            >
              {#if item.text.trim()}
                <span class="excerpt" dir={lang === 'ar' ? 'rtl' : 'ltr'} {lang}>
                  <BidiText text={item.text} {lang} clamped />
                </span>
              {:else}
                <span class="excerpt muted">{$t('guide.list.noText')}</span>
              {/if}
              <span class="go">{$t('guide.list.goTo')}</span>
            </button>
          </div>
          {#if actions.length}
            <div class="row-actions">
              {#each actions as action (action.label)}
                <Button
                  aria-disabled={action.disabled}
                  onclick={() => !action.disabled && action.onclick(item.id)}
                >
                  {$t(action.label)}
                </Button>
              {/each}
            </div>
          {/if}
        </li>
      {/each}
    </ul>
    {#if items.length > MAX_ROWS}
      <p>{$t('guide.list.more', more(items.length - MAX_ROWS, $language))}</p>
    {/if}
  </div>
{/if}

<style>
  ul,
  p {
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-ui);
    line-height: var(--line-ui);
  }

  p {
    padding-inline: var(--space-2);
    color: var(--color-text-muted);
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }

  .excerpt {
    display: -webkit-box;
    overflow: hidden;
    flex: 1;
    min-inline-size: 0;
    overflow-wrap: anywhere;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }

  .row-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    padding-block-end: var(--space-2);
    padding-inline: var(--space-2);
  }

  .muted,
  .go {
    color: var(--color-text-muted);
  }

  .go {
    flex: none;
    font-size: var(--text-caption);
    line-height: var(--line-caption);
  }
</style>
