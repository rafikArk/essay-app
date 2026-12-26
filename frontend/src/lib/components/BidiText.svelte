<!-- A title or an excerpt with each foreign run and quote in its own <bdi> (research R2). -->
<script lang="ts">
  import { findBidiSpans, type BidiSpan, type EssayLang } from '../text/bidi';

  /**
   * `clamped` is for a text with a line clamp. WebKitGTK cuts the first letter of a right-to-left
   * or left-to-right run that the ellipsis ends. A box around each word of a run stops that.
   */
  let { text, lang, clamped = false }: { text: string; lang: EssayLang; clamped?: boolean } =
    $props();

  type Part = string | { dir: BidiSpan['dir']; parts: Part[] };

  function split(spans: BidiSpan[], from: number, to: number): Part[] {
    const parts: Part[] = [];
    let done = from;
    // The spans are in order, and an outer span comes before its inner spans.
    for (const span of spans) {
      if (span.from < done || span.to > to) continue;
      if (span.from > done) parts.push(text.slice(done, span.from));
      const inner = spans.slice(spans.indexOf(span) + 1);
      parts.push({ dir: span.dir, parts: split(inner, span.from, span.to) });
      done = span.to;
    }
    if (to > done) parts.push(text.slice(done, to));
    return parts;
  }

  const parts = $derived(split(findBidiSpans(text, lang), 0, text.length));
</script>

{#snippet words(run: string)}{#each run.split(/(\s+)/) as word}{#if word.trim()}<span class="word"
        >{word}</span
      >{:else}{word}{/if}{/each}{/snippet}

{#snippet show(list: Part[], inRun: boolean)}{#each list as part}{#if typeof part !== 'string'}<bdi
        dir={part.dir}>{@render show(part.parts, true)}</bdi
      >{:else if inRun && clamped}{@render words(part)}{:else}{part}{/if}{/each}{/snippet}

{@render show(parts, false)}

<style>
  .word {
    display: inline-block;
  }
</style>
