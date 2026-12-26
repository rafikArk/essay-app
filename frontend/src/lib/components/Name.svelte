<!--
  A name of the writer on one line, in a bidi isolate, with an ellipsis at its logical end
  (docs/design/patterns.md "Text cut"). The direction comes from the name, not from the interface.
-->
<script lang="ts">
  import { langOfName } from '../text/bidi';
  import BidiText from './BidiText.svelte';

  let { text }: { text: string } = $props();

  const lang = $derived(langOfName(text));
</script>

<bdi class="cut-name" dir={lang === 'ar' ? 'rtl' : 'ltr'}><BidiText {text} {lang} /></bdi>

<style>
  .cut-name {
    display: block;
    overflow: hidden;
    min-inline-size: 0;
    text-align: match-parent;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
