<!-- The reading list of step 3, one entry on each line (006 FR-022). -->
<script lang="ts">
  import { t } from '../../i18n';
  import { editReadingList } from '../../stores/guide';
  import { stripBidiControls } from '../../text/sanitize';
  import type { EssayLang } from '../../text/bidi';
  import '../field.css';

  let { value, lang, readOnly = false }: { value: string; lang: EssayLang; readOnly?: boolean } =
    $props();

  const id = $props.id();

  function changed(input: HTMLTextAreaElement): void {
    const clean = stripBidiControls(input.value);
    if (clean !== input.value) {
      const caret = stripBidiControls(input.value.slice(0, input.selectionStart)).length;
      input.value = clean;
      input.setSelectionRange(caret, caret);
    }
    editReadingList(clean);
  }
</script>

<div class="reading-list">
  <label for={id}>{$t('guide.reading.label')}</label>
  <textarea
    {id}
    class="field"
    rows="6"
    dir={lang === 'ar' ? 'rtl' : 'ltr'}
    {lang}
    spellcheck="true"
    maxlength="50000"
    readonly={readOnly}
    {value}
    oninput={(event) => changed(event.currentTarget)}></textarea>
</div>

<style>
  .reading-list {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    margin-block-start: var(--space-2);
  }

  label {
    font-size: var(--text-caption);
    color: var(--color-text-muted);
    line-height: var(--line-caption);
  }

  /* The field keeps its size while the writer types. */
  textarea.field {
    block-size: auto;
    padding-block: var(--space-1);
    line-height: var(--line-ui);
    font-size: var(--text-ui);
    resize: vertical;
  }
</style>
