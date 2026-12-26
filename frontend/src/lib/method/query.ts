// The read-only queries of the method tools (contracts/method-api.md). 006 reads them too.
import type { Node as ProseNode } from '@tiptap/pm/model';
import type { EditorState } from '@tiptap/pm/state';
import { essayLangKey } from '../editor/essayLang';
import type { EssayLang } from '../text/bidi';
import { countDoc, countText, textOfBlock } from '../text/counts';
import { sentencesOfBlock, type Sentence } from '../text/sentences';
import type { OutlineItem } from './types';

export { draftTarget } from './goals';

/**
 * The only count function (FR-017, FR-022). With a range, a sentence or a paragraph counts
 * when the range touches it. Only top-level paragraphs count as paragraphs (FR-018).
 */
export function methodCounts(
  doc: ProseNode,
  lang: EssayLang,
  from = 0,
  to = doc.content.size,
): { words: number; characters: number; sentences: number; paragraphs: number } {
  const { words, chars } = countDoc(doc, lang, from, to);
  let sentences = 0;
  let paragraphs = 0;
  doc.nodesBetween(from, to, (node, pos, parent) => {
    if (!node.isTextblock) return true;
    const found = sentencesOfBlock(node, lang);
    const start = pos + 1;
    sentences += found.filter((s) => start + s.from < to && start + s.to > from).length;
    // A paragraph with a letter or a digit has a sentence.
    if (parent === doc && found.length > 0) paragraphs++;
    return false;
  });
  return { words, characters: chars, sentences, paragraphs };
}

/** The top-level paragraphs with text. `itemId` is null when the outline has no such item. */
export function paragraphs(
  doc: ProseNode,
  lang: EssayLang,
): Array<{ blockId: string; itemId: string | null; sentences: number; words: number }> {
  const items = new Set(outlineItems(doc).map((item) => item.id));
  const found: ReturnType<typeof paragraphs> = [];
  doc.forEach((node) => {
    const sentences = sentencesOfBlock(node, lang).length;
    if (sentences === 0) return;
    const { id, outlineItem } = node.attrs;
    found.push({
      blockId: id,
      itemId: items.has(outlineItem) ? outlineItem : null,
      sentences,
      words: countText(textOfBlock(node), lang).words,
    });
  });
  return found;
}

/** The ids of the `sentenceRef` marks in one sentence, in text order. */
function refsIn(block: ProseNode, { from, to }: Sentence): string[] {
  const ids: string[] = [];
  block.nodesBetween(from, to, (node) => {
    for (const mark of node.marks) {
      if (mark.type.name === 'sentenceRef') ids.push(mark.attrs.id);
    }
  });
  return ids;
}

/** The first sentence of the document with the id. It owns the id (research R4). */
function ownerOf(doc: ProseNode, id: string, lang: EssayLang) {
  let owner: { blockPos: number; index: number } | undefined;
  doc.descendants((node, pos) => {
    if (owner) return false;
    if (!node.isTextblock) return true;
    const index = sentencesOfBlock(node, lang).findIndex((s) => refsIn(node, s).includes(id));
    if (index >= 0) owner = { blockPos: pos, index };
    return false;
  });
  return owner;
}

/**
 * The sentence at the cursor, or null. Between two sentences it is the first one. `range` has
 * offsets inside the block at `blockPos`.
 */
export function sentenceAt(
  state: EditorState,
): { blockPos: number; index: number; range: Sentence; id: string | null } | null {
  const lang = essayLangKey.getState(state)!;
  const { $from } = state.selection;
  const block = $from.parent;
  const sentences = sentencesOfBlock(block, lang);
  if (sentences.length === 0) return null;
  // The sentences are in text order.
  const started = sentences.filter((s) => s.from <= $from.parentOffset).length;
  const index = Math.max(started - 1, 0);
  const range = sentences[index];
  const blockPos = $from.before();
  const id = refsIn(block, range).find((ref) => {
    const owner = ownerOf(state.doc, ref, lang)!;
    return owner.blockPos === blockPos && owner.index === index;
  });
  return { blockPos, index, range, id: id ?? null };
}

export function outlineItems(doc: ProseNode): OutlineItem[] {
  return (doc.attrs.outline as OutlineItem[] | null) ?? [];
}

export function outlineStats(doc: ProseNode): { topLevel: number; total: number } {
  const items = outlineItems(doc);
  return { topLevel: items.filter((item) => item.level === 1).length, total: items.length };
}

/** The index after the item at `index` and its sub-items. */
export function subtreeEnd(items: OutlineItem[], index: number): number {
  let end = index + 1;
  while (end < items.length && items[end].level > items[index].level) end++;
  return end;
}

/** The section that holds the item, as indexes of `outlineItems`. `end` is not included. */
export function sectionOf(doc: ProseNode, itemId: string): { start: number; end: number } | null {
  const items = outlineItems(doc);
  let start = items.findIndex((item) => item.id === itemId);
  if (start < 0) return null;
  while (items[start].level > 1) start--;
  return { start, end: subtreeEnd(items, start) };
}

/** The top-level blocks that link to the item, in text order. */
export function linkedBlocks(doc: ProseNode, itemId: string, withSubItems: boolean): string[] {
  const items = outlineItems(doc);
  const index = items.findIndex((item) => item.id === itemId);
  if (index < 0) return [];
  const end = withSubItems ? subtreeEnd(items, index) : index + 1;
  const ids = new Set(items.slice(index, end).map((item) => item.id));
  const found: string[] = [];
  doc.forEach((node) => {
    if (ids.has(node.attrs.outlineItem)) found.push(node.attrs.id);
  });
  return found;
}

/** The item of a top-level block. Null for no link and for a dangling link. */
export function itemOfBlock(doc: ProseNode, blockId: string): OutlineItem | null {
  let link: string | null = null;
  doc.forEach((node) => {
    if (node.attrs.id === blockId) link = node.attrs.outlineItem;
  });
  return outlineItems(doc).find((item) => item.id === link) ?? null;
}

/** The items with text, and their parent items (FR-011). */
export function writtenItems(doc: ProseNode): Set<string> {
  const linked = new Set<string>();
  doc.forEach((node) => {
    if (/[\p{L}\p{N}]/u.test(node.textContent)) linked.add(node.attrs.outlineItem);
  });
  const written = new Set<string>();
  const path: string[] = [];
  for (const { id, level } of outlineItems(doc)) {
    path.length = level - 1;
    path.push(id);
    if (linked.has(id)) for (const own of [...path].reverse()) written.add(own);
  }
  return written;
}
