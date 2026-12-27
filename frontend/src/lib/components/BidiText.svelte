<!-- A title or an excerpt with each foreign run and quote in its own <bdi> (research R2). -->
<script lang="ts">
  import { findBidiSpans, type BidiSpan, type EssayLang } from '../text/bidi';

  /**
   * `clamped` is for a text with a line clamp. WebKitGTK cuts the first letter of a right-to-left
   * or left-to-right run that the ellipsis ends. A box around each word of a run stops that.
   */
  let {
    text,
    lang,
    clamped = false,
    mark,
  }: {
    text: string;
    lang: EssayLang;
    clamped?: boolean;
    /** The offsets of a match to fill. */
    mark?: { from: number; to: number };
  } = $props();

  type Part = { from: number; to: number } | { dir: BidiSpan['dir']; parts: Part[] };

  function split(spans: BidiSpan[], from: number, to: number): Part[] {
    const parts: Part[] = [];
    let done = from;
    // The spans are in order, and an outer span comes before its inner spans.
    for (const span of spans) {
      if (span.from < done || span.to > to) continue;
      if (span.from > done) parts.push({ from: done, to: span.from });
      const inner = spans.slice(spans.indexOf(span) + 1);
      parts.push({ dir: span.dir, parts: split(inner, span.from, span.to) });
      done = span.to;
    }
    if (to > done) parts.push({ from: done, to });
    return parts;
  }

  const parts = $derived(split(findBidiSpans(text, lang), 0, text.length));

  /** The pieces of one run of text. The match can start or end inside it. */
  function pieces({ from, to }: { from: number; to: number }) {
    const a = Math.min(Math.max(mark?.from ?? to, from), to);
    const b = Math.min(Math.max(mark?.to ?? to, a), to);
    return [
      { run: text.slice(from, a), marked: false },
      { run: text.slice(a, b), marked: true },
      { run: text.slice(b, to), marked: false },
    ].filter((piece) => piece.run);
  }
</script>

{#snippet words(run: string)}{#each run.split(/(\s+)/) as word}{#if word.trim()}<span class="word"
        >{word}</span
      >{:else}{word}{/if}{/each}{/snippet}

{#snippet plain(run: string, inRun: boolean)}{#if inRun && clamped}{@render words(run)}{:else}{run}{/if}{/snippet}

{#snippet show(list: Part[], inRun: boolean)}{#each list as part}{#if 'parts' in part}<bdi
        dir={part.dir}>{@render show(part.parts, true)}</bdi
      >{:else}{#each pieces(part) as piece}{#if piece.marked}<mark>{@render plain(piece.run, inRun)}</mark
          >{:else}{@render plain(piece.run, inRun)}{/if}{/each}{/if}{/each}{/snippet}

{@render show(parts, false)}

<style>
  .word {
    display: inline-block;
  }

  mark {
    background: var(--color-find-match);
    color: inherit;
  }
</style>
