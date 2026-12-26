<!--
  A name of the writer on one line, in a bidi isolate, with an ellipsis at its logical end
  (contracts/patterns.md "Text cut"). The direction comes from the name, not from the interface.
-->
<script lang="ts">
  import { isMixedName, langOfName } from '../text/bidi';
  import BidiText from './BidiText.svelte';

  let { text }: { text: string } = $props();

  const lang = $derived(langOfName(text));
</script>

<bdi class="cut-name" class:mixed={isMixedName(text)} dir={lang === 'ar' ? 'rtl' : 'ltr'}><BidiText {text} {lang} /></bdi>

<style>
  .cut-name {
    display: block;
    overflow: hidden;
    min-inline-size: 0;
    text-align: match-parent;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* `text-overflow` cuts at the visual edge. In a mixed name that edge can be the start of a
     run. A clamp to one line cuts in logical order. */
  .cut-name.mixed {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 1;
    line-clamp: 1;
    overflow-wrap: anywhere;
    white-space: normal;
  }
</style>
