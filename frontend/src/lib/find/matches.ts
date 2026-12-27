// The matches of the find bar (research R3 to R5). No DOM and no Svelte.
import type { Node as ProseNode } from "@tiptap/pm/model";
import { foldMap, type FoldOptions } from "../text/fold";

export type MatchWhere =
  /** Document positions. The range can contain footnote atoms. */
  | { kind: "text"; from: number; to: number }
  /** The position of the footnote node, and offsets in its text. */
  | { kind: "footnote"; pos: number; from: number; to: number };

export interface Match {
  where: MatchWhere;
  /** The position of the first character place in the textblock of the match. */
  blockStart: number;
}

/** A place in document order: a position, and the offset in a footnote text, or -1. */
export type Place = readonly [pos: number, offset: number];

export const placeOf = (where: MatchWhere): Place =>
  where.kind === "text" ? [where.from, -1] : [where.pos, where.from];

export const comparePlaces = (a: Place, b: Place): number =>
  a[0] - b[0] || a[1] - b[1];

type Folded = ReturnType<typeof foldMap>;

interface Block extends Folded {
  /** [offset in the block string, offset in the block content] of each run of characters. */
  runs: [number, number][];
  notes: { at: number; node: ProseNode }[];
}

// ProseMirror keeps an unchanged node, so an edit folds only the changed blocks (R5).
const caches = () => ({
  blocks: new WeakMap<ProseNode, Block>(),
  notes: new WeakMap<ProseNode, Folded>(),
});
const cacheOf = new Map<string, ReturnType<typeof caches>>();

function foldBlock(node: ProseNode, o: FoldOptions): Block {
  let text = "";
  const runs: Block["runs"] = [];
  const notes: Block["notes"] = [];
  node.forEach((child, offset) => {
    if (child.type.name === "footnote")
      return void notes.push({ at: offset, node: child });
    runs.push([text.length, offset]);
    // A hard break gives a line end. The search field holds one line, so no match crosses it.
    text += child.isText ? child.text! : "\n";
  });
  return { ...foldMap(text, o), runs, notes };
}

/** The offsets in the source of each match. The matches do not overlap. */
function search(
  block: Folded,
  query: string,
  found: (from: number, to: number) => void,
): void {
  let after = 0; // the end of the last match in the source
  for (let i = block.folded.indexOf(query); i >= 0;) {
    const from = block.start[i];
    if (from < after) {
      i = block.folded.indexOf(query, i + 1);
      continue;
    }
    after = block.end[i + query.length - 1];
    found(from, after);
    i = block.folded.indexOf(query, i + query.length);
  }
}

/** The position in the block content of the character at `index` of the block string. */
function contentOffset(runs: Block["runs"], index: number): number {
  let low = 0;
  let high = runs.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (runs[middle][0] <= index) low = middle;
    else high = middle - 1;
  }
  return runs[low][1] + index - runs[low][0];
}

/** All matches in document order. A footnote match is at the place of its marker. */
export function findMatches(
  doc: ProseNode,
  query: string,
  o: FoldOptions,
): Match[] {
  // A query of diacritics only matches nothing, also when the writer does not ignore them.
  if (!foldMap(query, { ...o, ignoreDiacritics: true }).folded) return [];
  const needle = foldMap(query, o).folded;
  const key = `${o.matchCase} ${o.ignoreDiacritics}`;
  let cache = cacheOf.get(key);
  if (!cache) cacheOf.set(key, (cache = caches()));
  const matches: Match[] = [];

  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let block = cache.blocks.get(node);
    if (!block) cache.blocks.set(node, (block = foldBlock(node, o)));
    const blockStart = pos + 1;
    const here: Match[] = [];
    const { runs } = block;
    search(block, needle, (from, to) => {
      here.push({
        where: {
          kind: "text",
          from: blockStart + contentOffset(runs, from),
          to: blockStart + contentOffset(runs, to - 1) + 1,
        },
        blockStart,
      });
    });
    for (const { at, node: note } of block.notes) {
      let folded = cache.notes.get(note);
      if (!folded)
        cache.notes.set(note, (folded = foldMap(note.attrs.text, o)));
      search(folded, needle, (from, to) => {
        here.push({
          where: { kind: "footnote", pos: blockStart + at, from, to },
          blockStart,
        });
      });
    }
    if (block.notes.length) {
      here.sort((a, b) => comparePlaces(placeOf(a.where), placeOf(b.where)));
    }
    for (const match of here) matches.push(match);
    return false;
  });
  return matches;
}
