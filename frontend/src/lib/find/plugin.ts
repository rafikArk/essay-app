// The state of the find bar (contracts/find-api.md): matches, current match, decorations.
import type { Node as ProseNode } from "@tiptap/pm/model";
import {
  Plugin,
  PluginKey,
  type EditorState,
  type Transaction,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { FoldOptions } from "../text/fold";
import { FIND_AFTER, FIND_REPLACE_ALL } from "./commands";
import "./find.css";
import {
  comparePlaces,
  findMatches,
  placeOf,
  type Match,
  type Place,
} from "./matches";

export interface FindState {
  open: boolean;
  /** The second row shows. */
  replace: boolean;
  query: string;
  replacement: string;
  options: FoldOptions;
  matches: Match[];
  /** -1 when there is no match. */
  current: number;
}

interface PluginState extends FindState {
  /** The place of the current match. The next update starts here. */
  anchor: Place;
  /** The document changed after the last update of the matches. */
  stale: boolean;
  decorations: DecorationSet;
}

/** The longest time between an edit and the update of the matches (FR-004). */
const DELAY = 100;

export const findKey = new PluginKey<PluginState>("find");

/** The matches in one footnote, as offsets in its text. */
export interface FootnoteMarks {
  ranges: { from: number; to: number }[];
  current?: { from: number; to: number };
}

/** A patch with `matches` asks for an update of the matches. */
export function setFind(
  tr: Transaction,
  patch: Partial<FindState>,
): Transaction {
  return tr.setMeta(findKey, patch);
}

/** The next or previous match, and around from the end to the start. */
export function nextMatch(state: EditorState, dir: 1 | -1): Transaction | null {
  const find = findKey.getState(state);
  if (!find?.matches.length) return null;
  const count = find.matches.length;
  return setFind(state.tr, { current: (find.current + dir + count) % count });
}

function decorate(
  doc: ProseNode,
  matches: Match[],
  current: number,
): DecorationSet {
  const found: Decoration[] = [];
  const notes = new Map<number, FootnoteMarks>();
  matches.forEach(({ where }, i) => {
    if (where.kind === "footnote") {
      const marks: FootnoteMarks = notes.get(where.pos) ?? { ranges: [] };
      const range = { from: where.from, to: where.to };
      marks.ranges.push(range);
      if (i === current) marks.current = range;
      notes.set(where.pos, marks);
    } else {
      const name =
        i === current ? "find-match find-match-current" : "find-match";
      found.push(Decoration.inline(where.from, where.to, { class: name }));
    }
  });
  // A footnote match marks its marker.
  for (const [pos, marks] of notes) {
    const name = marks.current ? "find-match find-match-current" : "find-match";
    const end = pos + doc.nodeAt(pos)!.nodeSize;
    // The footnote popover reads the marks.
    found.push(
      Decoration.node(pos, end, { class: name }, { findMarks: marks }),
    );
  }
  return DecorationSet.create(doc, found);
}

/** Finds the matches again. The current match is the first one at or after the anchor. */
function update(doc: ProseNode, find: PluginState): PluginState {
  const matches = find.open ? findMatches(doc, find.query, find.options) : [];
  let current = matches.findIndex(
    (m) => comparePlaces(placeOf(m.where), find.anchor) >= 0,
  );
  if (current < 0) current = matches.length ? 0 : -1;
  return withCurrent(doc, { ...find, matches, stale: false }, current);
}

function withCurrent(
  doc: ProseNode,
  find: PluginState,
  current: number,
): PluginState {
  const match = find.matches[current];
  return {
    ...find,
    current,
    anchor: match ? placeOf(match.where) : find.anchor,
    decorations: decorate(doc, find.matches, current),
  };
}

/** Moves the matches with the edit. A match whose content changes goes away. */
function mapped(tr: Transaction, find: PluginState): PluginState {
  const matches: Match[] = [];
  for (const { where, blockStart } of find.matches) {
    const start = tr.mapping.map(blockStart, -1);
    if (where.kind === "footnote") {
      const pos = tr.mapping.map(where.pos, 1);
      if (tr.doc.nodeAt(pos) !== tr.before.nodeAt(where.pos)) continue;
      matches.push({ where: { ...where, pos }, blockStart: start });
    } else {
      const from = tr.mapping.map(where.from, 1);
      const to = tr.mapping.map(where.to, -1);
      const old = tr.before.slice(where.from, where.to).content;
      if (from >= to || !tr.doc.slice(from, to).content.eq(old)) continue;
      matches.push({ where: { kind: "text", from, to }, blockStart: start });
    }
  }
  const anchor: Place = [tr.mapping.map(find.anchor[0], 1), find.anchor[1]];
  let current = matches.findIndex(
    (m) => comparePlaces(placeOf(m.where), anchor) >= 0,
  );
  if (current < 0) current = matches.length ? 0 : -1;
  // The decorations follow the edit. A dropped match loses its mark at the next update.
  const decorations = find.decorations.map(tr.mapping, tr.doc);
  return { ...find, matches, current, anchor, stale: true, decorations };
}

function apply(tr: Transaction, find: PluginState): PluginState {
  const patch: Partial<FindState> | undefined = tr.getMeta(findKey);
  let next = find;
  if (tr.docChanged && find.open) {
    const after: Place | undefined = tr.getMeta(FIND_AFTER);
    // A replace updates the matches at once.
    if (after) next = update(tr.doc, { ...find, anchor: after });
    else if (tr.getMeta(FIND_REPLACE_ALL)) next = update(tr.doc, find);
    else next = mapped(tr, find);
  }
  if (!patch) return next;

  const opens = patch.open === true && !next.open;
  const searches =
    opens || "open" in patch || "query" in patch || "options" in patch;
  next = { ...next, ...patch };
  if (opens) next.anchor = [tr.selection.from, -1];
  if (searches || "matches" in patch) return update(tr.doc, next);
  return "current" in patch ? withCurrent(tr.doc, next, next.current) : next;
}

export function findPlugin(): Plugin<PluginState> {
  return new Plugin<PluginState>({
    key: findKey,
    state: {
      init: () => ({
        open: false,
        replace: false,
        query: "",
        replacement: "",
        options: { matchCase: false, ignoreDiacritics: true },
        matches: [],
        current: -1,
        anchor: [0, -1],
        stale: false,
        decorations: DecorationSet.empty,
      }),
      apply,
    },
    props: {
      decorations: (state) => findKey.getState(state)!.decorations,
    },
    view() {
      let timer: ReturnType<typeof setTimeout> | undefined;
      return {
        update(view, previous) {
          const find = findKey.getState(view.state)!;
          if (find.stale && timer === undefined) {
            timer = setTimeout(() => {
              timer = undefined;
              if (findKey.getState(view.state)!.stale) {
                view.dispatch(setFind(view.state.tr, { matches: [] }));
              }
            }, DELAY);
          }
          // The current match comes into view. The cursor does not move.
          const before = findKey.getState(previous)!;
          if (find.current < 0 || find.stale) return;
          if (find.current === before.current && find.query === before.query)
            return;
          // In WebKit, ProseMirror puts the old scroll place back after this update. So wait.
          queueMicrotask(() => {
            if (view.isDestroyed) return;
            const shown = view.dom.querySelector(".find-match-current");
            // jsdom has no `scrollIntoView`.
            shown?.scrollIntoView?.({ block: "nearest" });
          });
        },
        destroy: () => clearTimeout(timer),
      };
    },
  });
}
