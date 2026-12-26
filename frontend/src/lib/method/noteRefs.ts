// Where the notes of a document show (research R9).
import type { Node as ProseNode } from '@tiptap/pm/model';
import type { NoteTarget } from '../api';
import { idsInDocument } from '../editor/extensions/sentence-ref';
import type { EssayLang } from '../text/bidi';
import { sentencesOfBlock } from '../text/sentences';
import { outlineItems, versionsOf } from './query';

/** The targets that a document holds. */
export interface NoteRefs {
  items: Set<string>;
  /** From a sentence id or an alias to the id that the document holds. */
  sentences: Map<string, string>;
}

/** The same targets as `doc.Refs` in Go, for the live document (research R9). */
export function noteRefs(doc: ProseNode): NoteRefs {
  const marked = idsInDocument(doc);
  const sentences = new Map<string, string>();
  for (const [id, { aliases }] of Object.entries(versionsOf(doc))) {
    if (!marked.has(id)) continue;
    for (const alias of aliases ?? []) sentences.set(alias, id);
  }
  for (const id of marked) sentences.set(id, id);
  return { items: new Set(outlineItems(doc).map((item) => item.id)), sentences };
}

/**
 * The target where a note shows in this session. A missing target gives the essay. The stored
 * target stays, so an undo attaches the note again.
 */
export function effectiveTarget(target: NoteTarget, refs: NoteRefs): NoteTarget {
  const ref = target.ref ?? '';
  if (target.kind === 'item' && refs.items.has(ref)) return target;
  const live = target.kind === 'sentence' ? refs.sentences.get(ref) : undefined;
  return live ? { kind: 'sentence', ref: live } : { kind: 'essay', ref: null };
}

export interface SentencePlace {
  /** The start of the first sentence of the marked text. */
  from: number;
  /** The end of its last sentence. */
  end: number;
  text: string;
}

/**
 * The place in the body of each id in `ids`, in text order. A sentence that is only in the
 * set-aside material has no place. A split keeps the mark in the first block (D110).
 */
export function sentencePlaces(
  doc: ProseNode,
  lang: EssayLang,
  ids: ReadonlySet<string>,
): Map<string, SentencePlace> {
  const places = new Map<string, SentencePlace>();
  if (!ids.size) return places;
  doc.descendants((block, pos) => {
    if (!block.isTextblock) return true;
    const marked = new Map<string, { from: number; to: number }>();
    block.forEach((child, offset) => {
      for (const mark of child.marks) {
        const id = mark.attrs.id as string;
        if (mark.type.name !== 'sentenceRef' || !ids.has(id) || places.has(id)) continue;
        const from = marked.get(id)?.from ?? offset;
        marked.set(id, { from, to: offset + child.nodeSize });
      }
    });
    if (!marked.size) return false;
    const sentences = sentencesOfBlock(block, lang);
    for (const [id, range] of marked) {
      const found = sentences.filter((s) => s.from < range.to && s.to > range.from);
      const from = found[0]?.from ?? range.from;
      const end = found.at(-1)?.to ?? range.to;
      const text = block.textBetween(from, end, '', ' ').trim();
      places.set(id, { from: pos + 1 + from, end: pos + 1 + end, text });
    }
    return false;
  });
  return new Map([...places].sort(([, a], [, b]) => a.end - b.end));
}
