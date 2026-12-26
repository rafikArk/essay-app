// Word and character counts for Arabic and English (research R4, FR-035 to FR-037).
import type { Node as ProseNode } from '@tiptap/pm/model';
import type { EssayLang } from './bidi';

export interface Counts {
  words: number;
  chars: number;
}

const segmenters = {
  en: {
    word: new Intl.Segmenter('en', { granularity: 'word' }),
    grapheme: new Intl.Segmenter('en', { granularity: 'grapheme' }),
  },
  ar: {
    word: new Intl.Segmenter('ar', { granularity: 'word' }),
    grapheme: new Intl.Segmenter('ar', { granularity: 'grapheme' }),
  },
};

export function countText(text: string, lang: EssayLang): Counts {
  // Tatweel stretches a word. It is not a letter.
  const plain = text.replaceAll('\u0640', '');
  let words = 0;
  // Do not use `isWordLike`: WebKitGTK gives false for a word that ends with a digit.
  for (const { segment } of segmenters[lang].word.segment(plain)) {
    if (/[\p{L}\p{N}]/u.test(segment)) words++;
  }
  const chars = Array.from(segmenters[lang].grapheme.segment(plain)).length;
  return { words, chars };
}

/**
 * The text of one textblock, or of a range inside its content. A footnote gives no text,
 * because the counts cover the body only.
 */
export function textOfBlock(block: ProseNode, from = 0, to = block.content.size): string {
  return block.textBetween(from, to, '', (leaf) => (leaf.type.name === 'hardBreak' ? ' ' : ''));
}

// A node never changes, so an edit counts only the changed blocks.
const cache = { en: new WeakMap<ProseNode, Counts>(), ar: new WeakMap<ProseNode, Counts>() };

/** The counts of the whole body, or of a range of it. Blocks join with one space. */
export function countDoc(doc: ProseNode, lang: EssayLang, from = 0, to = doc.content.size): Counts {
  let words = 0;
  let chars = 0;
  let blocks = 0;
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true;
    const start = pos + 1;
    const first = Math.max(from - start, 0);
    const last = Math.min(to - start, node.content.size);
    let counts: Counts | undefined;
    if (first === 0 && last === node.content.size) {
      counts = cache[lang].get(node);
      if (!counts) {
        counts = countText(textOfBlock(node), lang);
        cache[lang].set(node, counts);
      }
    } else {
      counts = countText(textOfBlock(node, first, Math.max(first, last)), lang);
    }
    // An empty block adds no space. The editor keeps an empty paragraph after a list.
    if (counts.chars > 0) {
      words += counts.words;
      chars += counts.chars;
      blocks++;
    }
    return false;
  });
  return { words, chars: chars + Math.max(blocks - 1, 0) };
}
