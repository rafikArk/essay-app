<!-- A title or an excerpt with each foreign run and quote in its own <bdi> (research R2). -->
<script lang="ts">
  import { findBidiSpans, type BidiSpan, type EssayLang } from '../text/bidi';

  let { text, lang }: { text: string; lang: EssayLang } = $props();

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

{#snippet show(list: Part[])}{#each list as part}{#if typeof part === 'string'}{part}{:else}<bdi
        dir={part.dir}>{@render show(part.parts)}</bdi
      >{/if}{/each}{/snippet}

{@render show(parts)}
