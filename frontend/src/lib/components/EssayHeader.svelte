<!-- The title, the topic, and the language of an essay. To show another essay, make a new one. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { setWindowTitle, type Lang, type MetaPatch } from '../api';
  import { t } from '../i18n';
  import { quoteFor } from '../text/quotes';
  import { stripBidiControls } from '../text/sanitize';

  let {
    title,
    topic,
    lang,
    readOnly = false,
    onchange,
  }: {
    title: string;
    topic: string;
    lang: Lang;
    readOnly?: boolean;
    onchange: (patch: MetaPatch) => void;
  } = $props();

  // The fields own their text after the first render.
  const initial = untrack(() => ({ title, topic }));
  let titleText = $state(initial.title);

  const dir = $derived(lang === 'ar' ? 'rtl' : 'ltr');

  // A placeholder is interface text in a field with the essay direction.
  // The isolate gives it its own direction, so its punctuation stays at its end.
  const isolate = (text: string): string => `\u2068${text}\u2069`;

  $effect(() => {
    const shown = titleText.trim() || $t('app.name');
    setWindowTitle(shown).catch((error) => console.error(error));
  });

  function changed(field: 'title' | 'topic', input: HTMLInputElement): void {
    const clean = stripBidiControls(input.value);
    if (clean !== input.value) {
      const before = input.value.slice(0, input.selectionStart ?? input.value.length);
      const caret = stripBidiControls(before).length;
      input.value = clean;
      input.setSelectionRange(caret, caret);
    }
    if (field === 'title') titleText = clean;
    onchange({ [field]: clean });
  }

  function smartQuote(event: InputEvent & { currentTarget: HTMLInputElement }): void {
    const { data, inputType, currentTarget: input } = event;
    if (inputType !== 'insertText' || (data !== '"' && data !== "'")) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const quote = quoteFor(input.value.slice(0, start).slice(-1), data, lang);
    if (quote === data) return;
    event.preventDefault();
    // execCommand keeps the native undo of the field.
    if (document.execCommand?.('insertText', false, quote)) return;
    input.setRangeText(quote, start, end, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
</script>

<header class="essay-header">
  <div class="row">
    <input
      class="title"
      type="text"
      {dir}
      {lang}
      maxlength="500"
      readonly={readOnly}
      spellcheck="true"
      placeholder={isolate($t('header.title'))}
      aria-label={$t('header.title')}
      value={initial.title}
      onbeforeinput={smartQuote}
      oninput={(event) => changed('title', event.currentTarget)}
    />
    <select
      aria-label={$t('header.lang')}
      value={lang}
      disabled={readOnly}
      onchange={(event) => onchange({ lang: event.currentTarget.value as Lang })}
    >
      <option value="en" lang="en">{$t('lang.en')}</option>
      <option value="ar" lang="ar">{$t('lang.ar')}</option>
    </select>
  </div>
  <input
    class="topic"
    type="text"
    {dir}
    {lang}
    maxlength="1000"
    readonly={readOnly}
    spellcheck="true"
    placeholder={isolate($t('header.topic'))}
    aria-label={$t('header.topic')}
    value={initial.topic}
    onbeforeinput={smartQuote}
    oninput={(event) => changed('topic', event.currentTarget)}
  />
</header>

<style>
  .essay-header {
    inline-size: 100%;
    max-inline-size: var(--editor-measure);
    margin-inline: auto;
    padding-block-start: var(--space-4);
    padding-inline: var(--column-padding);
    container-type: inline-size;
  }

  .row {
    display: flex;
    gap: var(--space-3);
    align-items: center;
  }

  input {
    inline-size: 100%;
    padding-block: var(--space-1);
    padding-inline: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font-family: var(--font-text);
    text-align: start;
    /* The essay language sets the direction of each field (FR-021). */
    unicode-bidi: isolate;
  }

  .title {
    min-inline-size: 0;
    font-size: calc(var(--text-body) * 1.5);
    line-height: var(--line-title);
    font-weight: 700;
  }

  .topic {
    color: var(--color-text-muted);
    font-size: var(--text-body);
    line-height: var(--line-body);
  }

  /* A field cannot wrap its placeholder, so a narrow column makes it smaller (SC-008). */
  .topic::placeholder {
    font-size: clamp(0.7em, 5.5cqi, 1em);
  }
</style>
