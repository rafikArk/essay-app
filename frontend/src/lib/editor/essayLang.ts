// The essay language: `lang` and `dir` on the editor, and `dir` on each block (research R2).
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Dir, EssayLang } from '../text/bidi';

export const essayLangKey = new PluginKey<EssayLang>('essayLanguage');

const dirOf = (lang: EssayLang): Dir => (lang === 'ar' ? 'rtl' : 'ltr');

/** The plugin of the essay language. */
export function essayLanguage(initial: EssayLang) {
  return Extension.create({
    name: 'essayLanguage',
    addProseMirrorPlugins: () => [
      new Plugin<EssayLang>({
        key: essayLangKey,
        state: {
          init: () => initial,
          apply: (tr, lang) => tr.getMeta(essayLangKey) ?? lang,
        },
        props: {
          attributes: (state) => {
            const lang = essayLangKey.getState(state)!;
            return { lang, dir: dirOf(lang) };
          },
          decorations: (state) => {
            const dir = dirOf(essayLangKey.getState(state)!);
            const found: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (node.isBlock) found.push(Decoration.node(pos, pos + node.nodeSize, { dir }));
            });
            return DecorationSet.create(state.doc, found);
          },
        },
      }),
    ],
  });
}
