// A term in the other language (FR-032, research R7).
import { Mark, mergeAttributes } from '@tiptap/core';
import { essayLangKey } from '../essayLang';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    foreignTerm: {
      /** Marks the selection with the other language, or removes the mark. */
      toggleForeignTerm: () => ReturnType;
    };
  }
}

export const ForeignTerm = Mark.create({
  name: 'foreignTerm',

  addAttributes() {
    return { lang: { default: null } };
  },

  parseHTML() {
    return [{ tag: 'span[data-foreign-term]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-foreign-term': '',
        class: 'foreign-term',
        dir: HTMLAttributes.lang === 'ar' ? 'rtl' : 'ltr',
        spellcheck: 'false',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      toggleForeignTerm:
        () =>
        ({ state, commands }) => {
          const lang = essayLangKey.getState(state) === 'ar' ? 'en' : 'ar';
          const { empty, $from } = state.selection;
          const type = state.schema.marks[this.name];
          if (!this.editor.isActive(this.name)) return commands.setMark(this.name, { lang });
          // At the end of a term, only the text that follows loses the mark.
          const inside =
            type.isInSet($from.nodeBefore?.marks ?? []) &&
            type.isInSet($from.nodeAfter?.marks ?? []);
          return commands.unsetMark(this.name, { extendEmptyMarkRange: !empty || !!inside });
        },
    };
  },

  addKeyboardShortcuts() {
    // The key name is lower case. The keymap then matches it with each keyboard layout.
    return { 'Mod-Shift-l': () => this.editor.commands.toggleForeignTerm() };
  },
});
