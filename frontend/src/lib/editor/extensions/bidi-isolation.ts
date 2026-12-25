// Bidi isolation for display only (research R2). The plugin adds decorations.
// The document does not change.
import { Extension } from '@tiptap/core';
import type { Node as ProseNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, type Transaction } from '@tiptap/pm/state';
import { AddMarkStep, RemoveMarkStep } from '@tiptap/pm/transform';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { findBidiSpans, type BidiSpan, type EssayLang } from '../../text/bidi';
import { essayLangKey } from '../essayLang';

interface State {
  lang: EssayLang;
  set: DecorationSet;
}

const key = new PluginKey<State>('bidiIsolation');

// The letters of the essay language.
const OWN_LETTER = {
  ar: /\p{Script=Arabic}/u,
  en: /[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}]/u,
};
// The Unicode controls LRI, RLI, and PDI.
const OPEN = { ltr: '\u2066', rtl: '\u2067' };
const CLOSE = '\u2069';

/** A character that only the display has. The document and the clipboard do not get it. */
function control(pos: number, char: string, side: number): Decoration {
  const toDOM = () => {
    const element = document.createElement('span');
    element.textContent = char;
    return element;
  };
  // With no marks, the two characters of a pair are never in different mark elements.
  const spec = { side, marks: [], key: `bidi-${char}`, ignoreSelection: true };
  return Decoration.widget(pos, toDOM, spec);
}

/** Returns true when a mark or an inline node starts inside the span. */
function crosses(node: ProseNode, { from, to }: BidiSpan): boolean {
  let found = false;
  node.forEach((_child, offset) => {
    if (offset > from && offset < to) found = true;
  });
  return found;
}

function decorate(node: ProseNode, pos: number, lang: EssayLang): Decoration[] {
  // Each inline node is one character, so the offsets match the positions.
  const text = node.textBetween(0, node.content.size, undefined, '\uFFFC');
  const spans = findBidiSpans(text, lang);
  const other = lang === 'ar' ? 'en' : 'ar';
  const essayDir = lang === 'ar' ? 'rtl' : 'ltr';
  const against = (s: BidiSpan) => s.kind === 'quote' && s.dir !== essayDir;
  const within = (s: BidiSpan, q: BidiSpan) => q !== s && s.from >= q.from && s.to <= q.to;

  // ProseMirror cannot keep one element around a mark, a footnote, or a smaller decoration.
  // It makes parts, and the parts can change order. So a span with parts is not an element.
  // Two control characters isolate it. This applies also to a quote against the essay
  // direction that has words of the essay language, because these words keep spell check.
  const split = new Set(
    spans.filter(
      (s) => crosses(node, s) || (against(s) && OWN_LETTER[lang].test(text.slice(s.from, s.to))),
    ),
  );
  // In a quote against the essay direction with no parts, the one element does all the work.
  const covered = spans.filter((s) => against(s) && !split.has(s));
  // In a quote with parts, an inner quote needs nothing.
  const open = spans.filter((s) => against(s) && split.has(s));

  return spans
    .filter((s) => !covered.some((q) => within(s, q)))
    .filter((s) => !(s.kind === 'quote' && open.some((q) => within(s, q))))
    .flatMap((span) => {
      const from = pos + 1 + span.from;
      const to = pos + 1 + span.to;
      const { kind, dir } = span;
      const unchecked = { lang: other, spellcheck: 'false' };

      // No `dir` and no isolation class: a part must not isolate again.
      const part = () => Decoration.inline(from, to, { class: 'bidi-part', ...unchecked });
      // A run in a quote with parts needs no isolation of its own, only no spell check.
      if (open.some((q) => within(span, q))) return [part()];
      if (split.has(span)) {
        const isolate = [control(from, OPEN[dir], 1), control(to, CLOSE, -1)];
        return kind === 'run' ? [...isolate, part()] : isolate;
      }
      const whole = against(span);
      // `nodeName` gives the span its own element.
      return [
        Decoration.inline(from, to, {
          nodeName: 'bdi',
          class: whole ? 'bidi-quote bidi-run' : `bidi-${kind}`,
          dir,
          ...(kind === 'run' || whole ? unchecked : {}),
        }),
      ];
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
  tr.steps.forEach((step, i) => {
    const rest = tr.mapping.slice(i + 1);
    const add = (from: number, to: number) =>
      tr.doc.nodesBetween(rest.map(from, -1), rest.map(to, 1), (node, pos) => {
        if (node.isTextblock) changed.set(pos, node);
      });
    // A mark step moves no position, so its map is empty.
    if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) add(step.from, step.to);
    else step.getMap().forEach((_oldFrom, _oldTo, from, to) => add(from, to));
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
