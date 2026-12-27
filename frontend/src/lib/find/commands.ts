// Replace one match or all matches (research R6). Each command gives one transaction.
import { closeHistory } from "@tiptap/pm/history";
import type { Node as ProseNode } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { FOOTNOTE_MAX_LENGTH } from "../editor/extensions/footnote";
import { stripBidiControls } from "../text/sanitize";
import { comparePlaces, placeOf, type Match, type Place } from "./matches";

/** The meta of `replaceOne`: the place after the new text, where the next match starts. */
export const FIND_AFTER = "findAfter";
/** The meta of `replaceAll`: the number of replaced matches. */
export const FIND_REPLACE_ALL = "findReplaceAll";

type TextMatch = { from: number; to: number };

/** Replaces text matches and footnote matches, the last one first. */
function replace(
  state: EditorState,
  matches: readonly Match[],
  text: string,
): { tr: Transaction; count: number; after: Place } | null {
  const tr = state.tr;
  const notes = new Map<number, TextMatch[]>();
  const texts: TextMatch[] = [];
  const ordered = [...matches].sort((a, b) =>
    comparePlaces(placeOf(a.where), placeOf(b.where)),
  );
  for (const { where } of ordered) {
    if (where.kind === "text") texts.push(where);
    else notes.set(where.pos, [...(notes.get(where.pos) ?? []), where]);
  }
  let count = 0;
  let after: Place = [0, -1];

  // Footnotes first: the positions do not change, and a text match then moves the new footnote.
  for (const [pos, ranges] of notes) {
    const node = tr.doc.nodeAt(pos)!;
    const old: string = node.attrs.text;
    let next = old;
    for (const { from, to } of [...ranges].reverse()) {
      next = next.slice(0, from) + text + next.slice(to);
    }
    // The footnote must not grow above its limit.
    if ([...next].length > Math.max(FOOTNOTE_MAX_LENGTH, [...old].length))
      continue;
    tr.setNodeMarkup(pos, undefined, { ...node.attrs, text: next });
    count += ranges.length;
    after = [pos, ranges.at(-1)!.from + text.length];
  }

  for (const { from, to } of [...texts].reverse()) {
    const { marks } = tr.doc.resolve(from).nodeAfter!;
    const atoms: ProseNode[] = [];
    tr.doc.nodesBetween(from, to, (node) => {
      if (node.type.name === "footnote") atoms.push(node);
    });
    const added = text ? [state.schema.text(text, marks)] : [];
    tr.replaceWith(from, to, [...added, ...atoms]);
  }
  count += texts.length;
  // The place in a single replace of a text match.
  if (texts.length) after = [texts[0].from + text.length, -1];

  return count ? { tr, count, after } : null;
}

/** The replace field gives one line. The app stores no hidden direction control. */
const clean = (text: string) =>
  stripBidiControls(text.replace(/\r\n?|\n/g, " "));

/** One undo step, apart from the typing and the replace before and after it. */
const oneStep = (tr: Transaction) =>
  closeHistory(tr).setMeta("addToHistory", true);

/** `null` when the editor is not editable, or when nothing can change. */
export function replaceOne(
  state: EditorState,
  match: Match,
  text: string,
  editable: boolean,
): Transaction | null {
  const done = editable ? replace(state, [match], clean(text)) : null;
  return (
    done && oneStep(done.tr).setMeta(FIND_AFTER, done.after).scrollIntoView()
  );
}

export function replaceAll(
  state: EditorState,
  matches: readonly Match[],
  text: string,
  editable: boolean,
): Transaction | null {
  const done = editable ? replace(state, matches, clean(text)) : null;
  return done && oneStep(done.tr).setMeta(FIND_REPLACE_ALL, done.count);
}
