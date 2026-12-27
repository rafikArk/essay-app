// The method data of a document (specs/002-method-tools/data-model.md).
import type { JSONContent } from '@tiptap/core';

export type SectionColor =
  'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple' | 'gray';

export interface OutlineItem {
  id: string;
  /** One topic sentence in plain text. */
  text: string;
  level: 1 | 2 | 3;
  /** Level 1 only. */
  color: SectionColor | null;
  /** It hides the sub-items in the outline view only. */
  collapsed: boolean;
}

export interface VersionEntry {
  /** Exactly one slot is `null`: the chosen version, with its text in the body. */
  list: (JSONContent[] | null)[];
  aliases: string[];
}

/** The key is the id of a `sentenceRef` mark. */
export type Versions = Record<string, VersionEntry>;

export interface SetAsideOrigin {
  blockId: string | null;
  offset: number | null;
  prevBlockId: string | null;
  nextBlockId: string | null;
  outlineItem: string | null;
}

export interface SetAsideEntry {
  id: string;
  /** Unix milliseconds. */
  savedAt: number;
  /** `Slice.toJSON()`. */
  slice: { content: JSONContent[]; openStart: number; openEnd: number };
  origin: SetAsideOrigin;
}
