<!-- The language, the title, and the topic of an essay. To show another essay, make a new one. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { setWindowTitle, type Lang, type MetaPatch } from '../api';
  import { t } from '../i18n';
  import { quoteFor } from '../text/quotes';
  import { isolate } from '../text/isolate';
  import { stripBidiControls } from '../text/sanitize';
  import UiIcon from './icons/UiIcon.svelte';

  let {
    title,
    topic,
    lang,
    readOnly = false,
    preview = false,
    onchange,
    onenter,
  }: {
    title: string;
    topic: string;
    lang: Lang;
    readOnly?: boolean;
    /** The header of a version. It is view-only, and the window keeps the essay title. */
    preview?: boolean;
    onchange: (patch: MetaPatch) => void;
    /** `Enter` in the last field moves the writer to the essay text. */
    onenter?: () => void;
  } = $props();

  // The fields own their text after the first render.
  const initial = untrack(() => ({ title, topic }));
  let titleText = $state(initial.title);
  let topicText = $state(initial.topic);
  let topicField = $state<HTMLTextAreaElement>();

  const dir = $derived(lang === 'ar' ? 'rtl' : 'ltr');

  const viewOnly = $derived(readOnly || preview);

  $effect(() => {
    if (preview) return;
    const shown = titleText.trim() || $t('app.name');
    setWindowTitle(shown).catch((error) => console.error(error));
  });

  // A field holds one paragraph, so a pasted break becomes a space.
  const oneLine = (text: string): string =>
    stripBidiControls(text).replace(/\r\n|[\r\n\u2028\u2029]/g, ' ');

  function changed(field: 'title' | 'topic', input: HTMLTextAreaElement): void {
    const clean = oneLine(input.value);
    if (clean !== input.value) {
      const before = input.value.slice(0, input.selectionStart ?? input.value.length);
      const caret = oneLine(before).length;
      input.value = clean;
      input.setSelectionRange(caret, caret);
    }
    if (field === 'title') titleText = clean;
    else topicText = clean;
    onchange({ [field]: clean });
  }

  function enter(event: KeyboardEvent, field: 'title' | 'topic'): void {
    // An input method uses `Enter` to accept its text.
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    if (field === 'title' && topicField) topicField.focus();
    else onenter?.();
  }

  function smartQuote(event: InputEvent & { currentTarget: HTMLTextAreaElement }): void {
    const { data, inputType, currentTarget: input } = event;
    if (inputType !== 'insertText' || (data !== '"' && data !== "'")) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const quote = quoteFor(input.value.slice(0, start).slice(-1), data, lang);
    if (quote === data) return;
    event.preventDefault();
    // execCommand sends the usual input events, so undo has the step.
    if (document.execCommand?.('insertText', false, quote)) return;
    input.setRangeText(quote, start, end, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
</script>

<header class="essay-header" data-tour="essay-header">
  <div class="language">
    <UiIcon name="language" />
    <select
      aria-label={$t('header.lang')}
      value={lang}
      disabled={viewOnly}
      onchange={(event) => onchange({ lang: event.currentTarget.value as Lang })}
    >
      <option value="en" lang="en">{$t('lang.en')}</option>
      <option value="ar" lang="ar">{$t('lang.ar')}</option>
    </select>
  </div>
  <!-- The hidden copy of the text gives the field its height. -->
  <div class="grow title-box" data-value={titleText || isolate($t('header.title'))} {dir} {lang}>
    <textarea
      class="title"
      rows="1"
      {dir}
      {lang}
      maxlength="500"
      readonly={viewOnly}
      spellcheck="true"
      placeholder={isolate($t('header.title'))}
      aria-label={$t('header.title')}
      value={initial.title}
      onbeforeinput={smartQuote}
      onkeydown={(event) => enter(event, 'title')}
      oninput={(event) => changed('title', event.currentTarget)}></textarea>
  </div>
  {#if !viewOnly || topicText}
    <div class="grow topic-box" data-value={topicText || isolate($t('header.topic'))} {dir} {lang}>
      <textarea
        bind:this={topicField}
        class="topic"
        rows="1"
        {dir}
        {lang}
        maxlength="1000"
        readonly={viewOnly}
        spellcheck="true"
        placeholder={isolate($t('header.topic'))}
        aria-label={$t('header.topic')}
        value={initial.topic}
        onbeforeinput={smartQuote}
        onkeydown={(event) => enter(event, 'topic')}
        oninput={(event) => changed('topic', event.currentTarget)}></textarea>
    </div>
  {/if}
</header>

<style>
  /* The language row is inside the space above the title: 8 + 32 + 8 = `--space-12`. */
  .essay-header {
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block-start: var(--space-2);
    padding-inline: var(--column-padding);
  }

  .language {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    justify-content: flex-end;
    block-size: var(--size-control);
    margin-block-end: var(--space-2);
    color: var(--color-text-muted);
  }

  .grow {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    /* The hover fill has some space around the text. The text stays on the column edge. */
    margin-inline: calc(-1 * var(--space-1));
    font-family: var(--font-text);
    text-align: start;
    /* The essay language sets the direction of each field (FR-021). */
    unicode-bidi: isolate;
  }

  .grow::after,
  textarea {
    grid-area: 1 / 1;
    min-inline-size: 0;
    padding-block: 0;
    padding-inline: var(--space-1);
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .grow::after {
    content: attr(data-value) ' ';
    visibility: hidden;
  }

  textarea {
    inline-size: 100%;
    overflow: hidden;
    margin: 0;
    border: 0;
    border-radius: var(--radius-small);
    background: transparent;
    color: inherit;
    resize: none;
    unicode-bidi: isolate;
  }

  textarea:hover:not(:read-only, :focus) {
    background: var(--color-fill-hover);
  }

  textarea:active:not(:read-only) {
    background: var(--color-fill-pressed);
  }

  /* The caret marks the focus (docs/design/components.md "Essay title and topic"). */
  textarea:focus-visible {
    outline: none;
  }

  .title-box {
    font-size: var(--text-title);
    line-height: var(--line-title);
    font-weight: 700;
  }

  .topic-box {
    color: var(--color-text-muted);
    font-size: var(--text-body);
    line-height: var(--line-body);
  }
</style>
