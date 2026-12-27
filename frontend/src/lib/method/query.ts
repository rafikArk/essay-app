// The read-only queries of the method tools (contracts/method-api.md). 006 reads them too.
import type { Node as ProseNode } from '@tiptap/pm/model';
import type { JSONContent } from '@tiptap/core';
import type { EditorState } from '@tiptap/pm/state';
import { essayLangKey } from '../editor/essayLang';
import type { EssayLang } from '../text/bidi';
import { countDoc, countText, textOfBlock } from '../text/counts';
import { sentencesOfBlock, type Sentence } from '../text/sentences';
import type { OutlineItem, SetAsideEntry, VersionEntry, Versions } from './types';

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
export function refsIn(block: ProseNode, { from, to }: Sentence): string[] {
  const ids: string[] = [];
  block.nodesBetween(from, to, (node) => {
    for (const mark of node.marks) {
      if (mark.type.name === 'sentenceRef') ids.push(mark.attrs.id);
    }
  });
  return ids;
}

/**
 * The range of all text with a mark of `ids` in the block, as offsets, with no space at its
 * ends. It is the text of the chosen version, and it can hold two sentences (D108).
 */
export function markedRange(block: ProseNode, ids: string[]): Sentence | null {
  let from = -1;
  let to = -1;
  block.forEach((node, offset) => {
    const has = node.marks.some((m) => m.type.name === 'sentenceRef' && ids.includes(m.attrs.id));
    if (!has) return;
    if (from < 0) from = offset;
    to = offset + node.nodeSize;
  });
  if (from < 0) return null;
  const text = block.textBetween(from, to, '', '\ufffc');
  return { from: from + text.length - text.trimStart().length, to: from + text.trimEnd().length };
}

/** The first sentence of the document with the id. It owns the id (research R4). */
export function ownerOf(doc: ProseNode, id: string, lang: EssayLang) {
  let owner: { blockPos: number; index: number; range: Sentence } | undefined;
  doc.descendants((node, pos) => {
    if (owner) return false;
    if (!node.isTextblock) return true;
    const index = sentencesOfBlock(node, lang).findIndex((s) => refsIn(node, s).includes(id));
    if (index >= 0) owner = { blockPos: pos, index, range: sentencesOfBlock(node, lang)[index] };
    return false;
  });
  return owner;
}

/**
 * The ids that one sentence owns, in text order. A join gives more than one. Each sentence in
 * the marked text of a chosen version owns its id (D109).
 */
export function sentenceIds(
  doc: ProseNode,
  blockPos: number,
  range: Sentence,
  lang: EssayLang,
): string[] {
  const block = doc.nodeAt(blockPos)!;
  const all = new Set(refsIn(block, { from: 0, to: block.content.size }));
  return [...all].filter((id) => {
    const marked = markedRange(block, [id])!;
    if (marked.from >= range.to || marked.to <= range.from) return false;
    return ownerOf(doc, id, lang)!.blockPos === blockPos;
  });
}

/**
 * The sentence at a position, or null. Between two sentences it is the first one. `range` has
 * offsets inside the block at `blockPos`. It covers the sentence and all the marked text of its
 * ids (D109). `index` is the index of the sentence at the position.
 */
export function sentenceAtPos(
  doc: ProseNode,
  pos: number,
  lang: EssayLang,
): { blockPos: number; index: number; range: Sentence; id: string | null } | null {
  const $pos = doc.resolve(pos);
  const block = $pos.parent;
  const sentences = sentencesOfBlock(block, lang);
  if (sentences.length === 0) return null;
  // The sentences are in text order.
  const started = sentences.filter((s) => s.from <= $pos.parentOffset).length;
  const index = Math.max(started - 1, 0);
  const sentence = sentences[index];
  const blockPos = $pos.before();
  const ids = sentenceIds(doc, blockPos, sentence, lang);
  const marked = markedRange(block, ids) ?? sentence;
  const range = {
    from: Math.min(sentence.from, marked.from),
    to: Math.max(sentence.to, marked.to),
  };
  return { blockPos, index, range, id: ids[0] ?? null };
}

/** The sentence that owns the id, or null. `range` is the range of `sentenceAtPos`. */
export function sentenceById(
  doc: ProseNode,
  lang: EssayLang,
  id: string,
): { blockPos: number; index: number; range: Sentence } | null {
  const owner = ownerOf(doc, id, lang);
  if (!owner) return null;
  const found = sentenceAtPos(doc, owner.blockPos + 1 + owner.range.from, lang)!;
  return { blockPos: found.blockPos, index: found.index, range: found.range };
}

/** The sentence at the cursor, or null. See `sentenceAtPos`. */
export const sentenceAt = (state: EditorState) =>
  sentenceAtPos(state.doc, state.selection.from, essayLangKey.getState(state)!);

export const versionsOf = (doc: ProseNode): Versions =>
  (doc.attrs.versions as Versions | null) ?? {};

/** NFC, each run of white space as one space, and no space at the ends. */
const normalized = (text: string): string =>
  text.replace(/\ufffc/g, '').normalize('NFC').replace(/\s+/g, ' ').trim();

/** The number of distinct texts in the live sentence and the stored slots (FR-028, D9). */
function countVersions(entries: VersionEntry[], liveText: string): number {
  const texts = [liveText];
  for (const slot of entries.flatMap((entry) => entry.list)) {
    if (slot) texts.push(slot.map((node) => node.text ?? ' ').join(''));
  }
  return new Set(texts.map(normalized).filter(Boolean)).size;
}

export function versionCount(doc: ProseNode, id: string | null, liveText: string): number {
  const entry = id === null ? undefined : versionsOf(doc)[id];
  return entry ? countVersions([entry], liveText) : 1;
}

/** `atLeast` is the number of sentences with `min` versions or more. */
export function sentenceVersionStats(
  doc: ProseNode,
  lang: EssayLang,
  min: number,
): { sentences: number; atLeast: number } {
  const versions = versionsOf(doc);
  // The first sentence with an id owns it, so one walk is enough.
  const owned = new Set<string>();
  let sentences = 0;
  let atLeast = 0;
  doc.descendants((node) => {
    if (!node.isTextblock) return true;
    for (const range of sentencesOfBlock(node, lang)) {
      const entries: VersionEntry[] = [];
      const ids: string[] = [];
      for (const id of refsIn(node, range)) {
        if (owned.has(id)) continue;
        owned.add(id);
        if (!versions[id]) continue;
        ids.push(id);
        entries.push(versions[id]);
      }
      const live = markedRange(node, ids) ?? range;
      const text = node.textBetween(live.from, live.to, '', (leaf) =>
        leaf.type.name === 'hardBreak' ? ' ' : '',
      );
      sentences++;
      if ((entries.length ? countVersions(entries, text) : 1) >= min) atLeast++;
    }
    return false;
  });
  return { sentences, atLeast };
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

/** The set-aside material, newest first. */
export function setAsideEntries(doc: ProseNode): SetAsideEntry[] {
  const list = (doc.attrs.setAside as SetAsideEntry[] | null) ?? [];
  // The list is in the order of the saves. Two saves can have the same time.
  return [...list].reverse().sort((a, b) => b.savedAt - a.savedAt);
}

const INLINE = ['text', 'hardBreak', 'footnote'];

const jsonText = (nodes: JSONContent[]): string =>
  nodes
    .map((node) => (node.type === 'hardBreak' ? ' ' : (node.text ?? jsonText(node.content ?? []))))
    .join(nodes.some((node) => INLINE.includes(node.type!)) ? '' : ' ');

/** The text of an entry on one line, for a list row. A footnote gives no text. */
export const setAsideText = (entry: SetAsideEntry): string =>
  jsonText(entry.slice.content).replace(/\s+/g, ' ').trim();
