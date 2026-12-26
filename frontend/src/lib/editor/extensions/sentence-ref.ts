// The identity of a sentence (FR-027, research R4). The mark has no look of its own.
import { Mark, mergeAttributes } from '@tiptap/core';

export const SentenceRef = Mark.create({
  name: 'sentenceRef',
  // Text that the writer types inside the sentence keeps the mark.
  inclusive: true,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-sentence-ref'),
        renderHTML: ({ id }) => ({ 'data-sentence-ref': id }),
      },
    };
  },

  parseHTML: () => [{ tag: 'span[data-sentence-ref]' }],

  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes(HTMLAttributes), 0],
});
