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
