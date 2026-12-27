<!-- One note as a list row (specs/002-method-tools/contracts/screens.md "Notes tab"). -->
<script lang="ts">
  import { t } from '../../i18n';
  import type { EssayLang } from '../../text/bidi';
  import BidiText from '../BidiText.svelte';
  import IconButton from '../IconButton.svelte';
  import '../listRow.css';

  interface Props {
    excerpt: string;
    lang: EssayLang;
    /** The editor of the note shows under the row. */
    open?: boolean;
    readOnly?: boolean;
    onopen?: () => void;
    ondelete?: () => void;
  }

  let { excerpt, lang, open = false, readOnly = false, onopen, ondelete }: Props = $props();

  function keydown(event: KeyboardEvent): void {
    if (event.key !== 'Delete' || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    ondelete?.();
  }
</script>

<div class="note-row list-row">
  <button
    type="button"
    class="row-main"
    aria-current={open || undefined}
    aria-expanded={open}
    aria-keyshortcuts={readOnly ? 'Enter' : 'Enter Delete'}
    onclick={onopen}
    onkeydown={keydown}
  >
    {#if excerpt.trim()}
      <span class="excerpt" dir={lang === 'ar' ? 'rtl' : 'ltr'} {lang}>
        <BidiText text={excerpt} {lang} />
      </span>
    {:else}
      <span class="excerpt muted">{$t('note.empty')}</span>
    {/if}
  </button>
  {#if !readOnly}
    <IconButton class="row-action" icon="trash" label={$t('note.delete')} onclick={ondelete} />
  {/if}
</div>

<style>
  .excerpt {
    flex: 1;
    overflow: hidden;
    min-inline-size: 0;
    font-family: var(--font-text);
    text-align: start;
    text-overflow: ellipsis;
    white-space: nowrap;
    unicode-bidi: isolate;
  }

  .muted {
    color: var(--color-text-muted);
    font-family: inherit;
  }
</style>
