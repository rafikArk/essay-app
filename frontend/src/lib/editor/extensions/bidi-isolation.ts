// Bidi isolation for display only (research R2). The plugin adds decorations.
// The document does not change.
import { Extension } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { findBidiSpans, type EssayLang } from '../../text/bidi';
import { essayLangKey } from '../essayLang';

interface State {
  lang: EssayLang;
  set: DecorationSet;
}

const key = new PluginKey<State>('bidiIsolation');

function decorate(node: ProseNode, pos: number, lang: EssayLang): Decoration[] {
  // Each inline node is one character, so the offsets match the positions.
  const text = node.textBetween(0, node.content.size, undefined, '\uFFFC');
  const spans = findBidiSpans(text, lang);

  // ProseMirror cannot keep one element around smaller decorations. It splits the quote,
  // and the parts can change order. So a quote with no letters of the essay language is
  // one element, which also has the attributes of its runs.
  const whole = spans.filter(({ from, to, kind, dir }) => {
    if (kind !== 'quote' || dir === (lang === 'ar' ? 'rtl' : 'ltr')) return false;
    let rest = text.slice(from, to);
    for (const run of [...spans].reverse()) {
      if (run.kind === 'run' && run.from >= from && run.to <= to) {
        rest = rest.slice(0, run.from - from) + rest.slice(run.to - from);
      }
    }
    return rest !== text.slice(from, to) && !/\p{L}/u.test(rest);
  });

  return spans
    .filter((s) => s.kind !== 'run' || !whole.some((q) => s.from >= q.from && s.to <= q.to))
    .map((span) => {
      const { from, to, kind, dir } = span;
      const isRun = kind === 'run' || whole.includes(span);
      // With `nodeName`, a run inside a quote gets its own element.
      return Decoration.inline(pos + 1 + from, pos + 1 + to, {
        nodeName: 'bdi',
        class: whole.includes(span) ? 'bidi-quote bidi-run' : `bidi-${kind}`,
        dir,
        ...(isRun ? { lang: lang === 'ar' ? 'en' : 'ar', spellcheck: 'false' } : {}),
      });
    });
}

function decorateAll(doc: ProseNode, lang: EssayLang): State {
  const found: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock) found.push(...decorate(node, pos, lang));
  });
  return { lang, set: DecorationSet.create(doc, found) };
}

/** Computes again only the textblocks that the transaction changed. */
function update(tr: Transaction, { lang, set }: State): State {
  const changed = new Map<number, ProseNode>();
  tr.mapping.maps.forEach((map, i) => {
    const rest = tr.mapping.slice(i + 1);
    map.forEach((_oldFrom, _oldTo, from, to) => {
      tr.doc.nodesBetween(rest.map(from, -1), rest.map(to, 1), (node, pos) => {
        if (node.isTextblock) changed.set(pos, node);
      });
    });
  });

  set = set.map(tr.mapping, tr.doc);
  for (const [pos, node] of changed) {
    set = set.remove(set.find(pos + 1, pos + node.nodeSize - 1));
    set = set.add(tr.doc, decorate(node, pos, lang));
  }
  return { lang, set };
}

export const BidiIsolation = Extension.create<{ lang: EssayLang }>({
  name: 'bidiIsolation',

  addOptions: () => ({ lang: 'en' }),

  addProseMirrorPlugins() {
    const initial = this.options.lang;
    return [
      new Plugin<State>({
        key,
        state: {
          init: (_config, state) => decorateAll(state.doc, initial),
          apply: (tr, value) => {
            const lang: EssayLang | undefined = tr.getMeta(essayLangKey);
            if (lang) return decorateAll(tr.doc, lang);
            return tr.docChanged ? update(tr, value) : value;
          },
        },
        props: { decorations: (state) => key.getState(state)!.set },
      }),
    ];
  },
});
